import type { Browser, Page } from "playwright-core";
import { getDomain } from "tldts";

export function site(hostname: string): string {
  const host = hostname.toLowerCase().replace(/^\.|\.$/g, "");
  return getDomain(host, { allowPrivateDomains: true }) ?? host;
}

export function linkedUrl(href: string, page: URL) {
  const url = URL.parse(href, page);
  if (!url || !/^https?:$/.test(url.protocol) || url.protocol !== page.protocol || url.port !== page.port ||
      site(url.hostname) !== site(page.hostname) || url.username || url.password) return;
  // Drop common referral tags. Other parameters may be required to select the right document.
  for (const key of url.searchParams.keys()) {
    if (!/^(?:ref|entry_point|utm_\w+)$/i.test(key)) return;
  }
  url.search = "";
  url.hash = "";
  return url;
}

// Linked pages get separate temporary sessions. Restrict each intercepted
// request to reads, including redirects. Signup forms need CSS for visibility.
export async function withLinkedPage<T>(
  browser: Browser, url: URL, scriptOrigins: ReadonlySet<string>,
  purpose: "policy" | "signup", inspect: (page: Page) => Promise<T>,
): Promise<T | null> {
  const context = await browser.newContext({ acceptDownloads: false, serviceWorkers: "block" });
  try {
    const page = await context.newPage();
    context.on("page", popup => void popup.close().catch(() => {}));
    // A popup can issue its first request before the page event. Apply the
    // session boundary to the whole context, then check each redirect via CDP.
    await context.route("**/*", route => {
      const request = route.request();
      let primary = false;
      try {
        primary = request.frame() === page.mainFrame();
      } catch {
        // Requests with no owning frame are outside this inspection.
      }
      return primary && request.method() === "GET" ? route.continue() : route.abort();
    });
    await context.routeWebSocket("**/*", socket => socket.close());
    const session = await context.newCDPSession(page);
    let remaining = 80;
    let documentRequest: string | undefined;
    let activeOrigin = url.origin;
    let redirects = 0;
    session.on("Fetch.requestPaused", ({ requestId, request, resourceType, redirectedRequestId }) => {
      const target = URL.parse(request.url);
      const sameOrigin = target?.origin === activeOrigin;
      const document = resourceType === "Document" && (documentRequest === undefined
        ? target?.href === url.href
        : purpose === "signup" && redirectedRequestId === documentRequest && redirects < 3 &&
          target && linkedUrl(target.href, url)?.href === target.href);
      const allowed = request.method === "GET" && remaining > 0 && target && !target.username && !target.password && (
        document ||
        (purpose === "signup" && resourceType === "Stylesheet" && (sameOrigin || scriptOrigins.has(target.origin))) ||
        (resourceType === "Script" && (sameOrigin || scriptOrigins.has(target.origin))) ||
        (sameOrigin && (resourceType === "XHR" || resourceType === "Fetch"))
      );
      if (allowed && document) {
        if (documentRequest) redirects++;
        documentRequest = requestId;
        activeOrigin = target.origin;
      }
      if (allowed) remaining--;
      const result = allowed ? session.send("Fetch.continueRequest", { requestId })
        : session.send("Fetch.failRequest", { requestId, errorReason: "BlockedByClient" });
      void result.catch(() => {}); // The context may close while a script is loading.
    });
    await session.send("Fetch.enable");
    const response = await page.goto(url.href, { waitUntil: "domcontentloaded", timeout: 8000 });
    if (!response?.ok() || !/^text\/html\b/i.test(response.headers()["content-type"] ?? "")) return null;
    if (new URL(page.url()).origin !== activeOrigin) return null;
    return await inspect(page);
  } finally {
    await context.close();
  }
}
