import type { Browser, Page } from "playwright-core";
import type { FormCategory } from "./core/categories.ts";
import { requirementMarkers } from "./core/requirements.ts";
import { linkedUrl, site, withLinkedPage } from "./linked-page.ts";
import { signupPrivacyLink, type PolicyLink } from "./terms.ts";
import { readFormNotices, type EvidenceSource } from "./compliance/evidence.ts";

const signupPath = /^\/(?:(?:[a-z]{2}(?:-[a-z]{2})?|auth|accounts?|users?|members?)\/){0,2}(?:sign[-_]?up|reg|register|registration|join|create[-_]?account|accounts?\/new|users?\/new)\/?$/i;
const signupName = /\b(?:sign[ _-]?up|register|registration|create (?:an? |your |new )?account|join (?:now|for free))\b|회원\s*가입|가입하기|(?:새\s*)?계정\s*만들기/i;
const unrelated = /\b(?:log[ _-]?in|sign[ _-]?in|newsletter|subscribe|mailing list|search|reset password|forgot password|webinar|event registration|meeting|video call|join (?:a |the )?(?:team|room|event|group|community))\b|로그인|뉴스레터|비밀번호 찾기|구독|검색|회의|미팅|모임 참여/i;

export function signupLink(page: URL, anchors: { href: string; label: string }[]) {
  let best: URL | undefined;
  let bestScore = 0;
  for (const { href, label } of anchors) {
    const url = linkedUrl(href, page);
    if (!url || (url.origin === page.origin && url.pathname === page.pathname)) continue;
    const name = label.trim().replace(/\s+/g, " ");
    if (unrelated.test(name) || /(?:^|\/)(?:logout|delete|unsubscribe|signin|login|oauth)(?:\/|$)/i.test(url.pathname)) continue;
    const path = signupPath.test(url.pathname);
    const join = /\/join\/?$/i.test(url.pathname);
    const account = signupName.test(name) && !/^join now$/i.test(name);
    // "Join" alone often opens a meeting or an invitation. A branded CTA
    // counts only on a plausible account entry point for this site.
    const brand = name.match(/^join ([\w-]+)$/i)?.[1].toLowerCase();
    const branded = brand && (path || /^\/start\/?$/i.test(url.pathname)) &&
      [site(page.hostname).split(".")[0], page.hostname.replace(/^www\./, "").split(".")[0]].includes(brand);
    if (join && !account && !branded) continue;
    const score = (path && !join ? 2 : 0) + (account || branded ? 1 : 0);
    if (score > bestScore) {
      bestScore = score;
      best = url;
    }
  }
  return best;
}

type Status = "required" | "optional" | "unknown";
interface Field {
  type: string;
  hint: string;
  label: string;
  legend?: string;
  description?: string;
  required: boolean;
  aria: string | null;
}
interface Form {
  identity: string;
  instructions: string;
  fields: Field[];
}

export interface SignupFields {
  required: string[];
  optional: string[];
  unknown: string[];
  unrecognized: number;
}

export interface SignupReport {
  source?: string;
  fields?: SignupFields;
  note?: string;
  incomplete?: boolean;
}

// Only fixed categories reach the terminal. A combined contact field is a single choice.
const categories: [FormCategory, RegExp][] = [
  ["password", /\bpassword|비밀번호|패스워드/i],
  ["username", /\b(?:user ?name|handle|login id|nickname|screen name)\b|아이디|사용자 ?(?:명|이름)|닉네임/i],
  ["organization", /\b(?:company|organization|employer)\b|회사|소속/i],
  ["first name", /\b(?:first|given) ?name\b/i],
  ["last name", /\b(?:last|family|sur) ?name\b|^성(?:\s|$)/i],
  ["name", /\b(?:full ?name|name)\b|성명|실명|이름/i],
  ["birth date", /\b(?:bday|birth(?:day|date)?|date of birth|dob)\b|생년월일|생일/i],
  ["gender", /\b(?:gender|sex)\b|성별/i],
  ["age", /\bage\b|나이|연령/i],
  ["postal code", /\b(?:postal ?code|zip(?: ?code)?)\b|우편번호/i],
  ["country", /\bcountry\b|국가|거주국/i],
  ["city", /\b(?:city|address level2)\b|도시/i],
  ["address", /\b(?:address|street|address line[123])\b|주소/i],
  ["government ID", /\b(?:national id|government id|passport|social security number)\b|주민등록번호|여권번호/i],
  ["profile photo", /\b(?:profile (?:picture|photo)|avatar)\b|프로필 사진/i],
];

function category(field: Field, dateParts: boolean): FormCategory | undefined {
  const text = (field.label + " " + field.hint).replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[_-]/g, " ");
  if (/\b(?:one time code|verification code|otp|security code|confirmation code)\b|인증\s*(?:번호|코드)/i.test(text)) return;
  if (field.type === "password") return "password";
  const email = /\be ?mail\b|이메일|전자우편/i.test(text);
  const phone = /\b(?:mobile|phone|telephone|tel|cellphone)\b|휴대폰|휴대전화|전화번호|핸드폰/i.test(text);
  if (email && phone && /\bor\b|\/|또는|혹은/i.test(text)) return "email or phone";
  if (field.type === "email") return "email";
  if (field.type === "tel") return "phone";
  if (email) return "email";
  if (phone) return "phone";
  if (dateParts && /\b(?:day|month|year)\b/i.test(text)) return "birth date";
  const direct = categories.find(([, pattern]) => pattern.test(text))?.[0];
  if (direct) return direct;
  // A legend may identify a group of radio buttons, not every input in a fieldset.
  if (field.type === "radio" || field.type === "radiogroup") {
    return categories.find(([, pattern]) => pattern.test(field.legend ?? ""))?.[0];
  }
  return undefined;
}

function status(field: Field, instructions: string): Status {
  const { aria } = field;
  const label = [field.label, field.description, field.type === "radio" ? field.legend : ""].join(" ");
  const star = /[*＊]/.test(label) && /(?:[*＊].{0,35}(?:required|필수)|(?:required|필수).{0,35}[*＊])/i.test(instructions);
  const markers = requirementMarkers(label, "form");
  const required = field.required || aria === "true" || star || markers.required;
  const optional = aria === "false" || markers.optional;
  if (required && optional) return "unknown";
  if (required) return "required";
  if (optional) return "optional";
  if (/^(?:all fields are (?:required|mandatory)|모든 항목.{0,8}필수)/im.test(instructions)) return "required";
  return "unknown";
}

export function signupFields(form: Form): SignupFields {
  const result: SignupFields = { required: [], optional: [], unknown: [], unrecognized: 0 };
  const statuses = new Map<string, Set<Status>>();
  const dateParts = /\b(?:birthday|date of birth)\b|생년월일|생일/i.test(form.instructions);
  for (const field of form.fields) {
    const label = category(field, dateParts);
    if (!label) {
      result.unrecognized++;
      continue;
    }
    const states = statuses.get(label) ?? new Set<Status>();
    states.add(status(field, form.instructions));
    statuses.set(label, states);
  }
  for (const [label, states] of statuses) {
    const status = states.size === 1 ? [...states][0] : "unknown";
    result[status].push(label);
  }
  return result;
}

async function readForms(page: Page) {
  const selector = ["input", "select", "textarea", '[role="combobox"]', '[role="radiogroup"]', '[role="textbox"]']
    .map(tag => tag + ":visible:not(:disabled)").join(",");
  return page.locator(selector).evaluateAll(elements => {
    const groups = new Map<Element, Form>();
    const text = (el: Element | null) => (el as HTMLElement | null)?.innerText?.trim() ?? "";
    const referenced = (el: Element, attr: string) => (el.getAttribute(attr) ?? "").split(/\s+/)
      .map(id => id ? text(document.getElementById(id)) : "").join(" ");
    for (const element of elements) {
      const control = element as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
      if (/^(hidden|submit|image|button|reset|search|checkbox)$/.test(control.type) ||
          ("readOnly" in control && control.readOnly) ||
          control.closest('[hidden], [inert], [aria-hidden="true"], [aria-disabled="true"], [aria-readonly="true"]')) continue;
      const owner = control.form ?? control.closest('form,[role=form],dialog,[role=dialog],main') ?? document.body;
      let group = groups.get(owner);
      if (!group) {
        const heading = text(owner.querySelector('h1,h2,legend,[role=heading]'));
        const buttons = Array.from(owner.querySelectorAll('button:not([type=button]),[role=button]'), text);
        const identity = [owner.id, owner.getAttribute("name"), owner.getAttribute("aria-label"),
          referenced(owner, "aria-labelledby"), owner.getAttribute("action")?.split("?")[0],
          heading, ...buttons].filter(Boolean).join(" ").replace(/[_-]/g, " ").slice(0, 500);
        const instructions = text(owner).split("\n").map(line => line.trim())
          .filter(line => /[*＊]|birthday|date of birth|생년월일|생일|^all fields|^모든 항목/i.test(line))
          .map(line => line.slice(0, 120)).slice(0, 20).join("\n");
        group = { identity, instructions, fields: [] };
        groups.set(owner, group);
      }
      const label = [control.getAttribute("aria-label"), referenced(control, "aria-labelledby").trim(),
        ...Array.from(control.labels ?? [], text)].filter(Boolean).join(" ").slice(0, 500) ||
        control.getAttribute("placeholder")?.slice(0, 500) || "";
      const description = referenced(control, "aria-describedby").slice(0, 300);
      const legend = text(control.closest("fieldset")?.querySelector("legend") ?? null).slice(0, 120);
      const hint = [control.autocomplete, control.name, control.id].filter(Boolean).join(" ").slice(0, 250);
      const radioRequired = control.type === "radio" && control.name && elements.some(other =>
        other instanceof HTMLInputElement && other.type === "radio" && other.form === control.form &&
        other.name === control.name && other.required);
      group.fields.push({ type: control.type ?? element.getAttribute("role") ?? "", label, hint, description, legend,
        required: control.required === true || !!radioRequired,
        aria: control.getAttribute("aria-required")?.toLowerCase() ?? null });
    }
    return { groups: [...groups.values()], heading: text(document.querySelector("h1")).slice(0, 120) };
  });
}

function hasRecognizedFields(fields: SignupFields | undefined) {
  return !!fields && fields.required.length + fields.optional.length + fields.unknown.length > 0;
}

async function inspectForm(page: Page, linked: boolean) {
  const { groups, heading } = await readForms(page);
  const path = new URL(page.url()).pathname;
  const onSignupPage = !unrelated.test(heading) && !unrelated.test(path) &&
    ((signupPath.test(path) && !/\/join\/?$/i.test(path)) || signupName.test(heading) || linked);
  const matches = groups.filter(group => !unrelated.test(group.identity) &&
    !group.fields.some(field => field.hint.includes("current-password")));
  const candidates = matches.filter(group => signupName.test(group.identity));
  if (!candidates.length && onSignupPage && matches.length === 1) candidates.push(matches[0]);
  const forms = candidates.map(signupFields);
  return forms.find(hasRecognizedFields) ?? forms[0];
}

export async function findSignup(page: Page) {
  const inline = await inspectForm(page, false);
  const anchors = await page.locator("a[href]:visible").evaluateAll(elements => elements.map(element => {
    const link = element as HTMLAnchorElement;
    return { href: link.href, label: (link.innerText || link.getAttribute("aria-label") || link.title || "").slice(0, 150) };
  }));
  return { inline, url: signupLink(new URL(page.url()), anchors) };
}

async function waitForSignupFields(page: Page) {
  const deadline = Date.now() + 2500;
  let fields: SignupFields | undefined;
  let previous = "";
  let stableSince = 0;
  // A search box can precede the signup form. Give controls that render in
  // several steps a short settling period within the same time budget.
  do {
    fields = await inspectForm(page, true);
    const snapshot = hasRecognizedFields(fields) ? JSON.stringify(fields) : "";
    if (snapshot !== previous) {
      previous = snapshot;
      stableSince = Date.now();
    } else if (snapshot && Date.now() - stableSince >= 250) break;
    await page.waitForTimeout(100);
  } while (Date.now() < deadline);
  return hasRecognizedFields(fields) ? fields : undefined;
}

export async function checkSignup(browser: Browser, found: Awaited<ReturnType<typeof findSignup>>,
  scriptOrigins: ReadonlySet<string>, follow: boolean, assess = false):
  Promise<SignupReport & { privacyLink?: PolicyLink; notices?: EvidenceSource[] }> {
  const { inline, url } = found;
  if (hasRecognizedFields(inline)) return { fields: inline, source: "Current page" };
  if (inline && !url) return { source: "Current page", note: "No recognizable signup fields on the current page.", incomplete: true };
  if (!url) return { note: "No visible signup form or eligible same-site link found." };
  if (!follow) return { note: "Linked signup page skipped." };
  const source = signupPath.test(url.pathname) && /^[a-z0-9.-]+$/i.test(url.hostname) ? url.href : url.hostname;
  const result = await withLinkedPage(browser, url, scriptOrigins, "signup", async page => {
    const fields = await waitForSignupFields(page);
    const notices = assess ? await readFormNotices(page, "Signup page").catch(() => []) : undefined;
    return { fields, privacyLink: await signupPrivacyLink(page).catch(() => undefined), notices };
  }).catch(() => null);
  if (!result) return { source, note: "Signup page unavailable.", incomplete: true };
  if (!result.fields) return { source, ...result, note: "No recognizable signup form on the linked page.", incomplete: true };
  return { source, ...result };
}

export function renderSignup(report: SignupReport) {
  const lines = ["Signup form" + (report.source ? " · " + report.source : "")];
  if (report.note) lines.push("  " + report.note);
  if (report.fields) {
    const { required, optional, unknown, unrecognized } = report.fields;
    lines.push("  Required: " + (required.join(", ") || "none marked"),
      "  Optional: " + (optional.join(", ") || "none marked"),
      "  Unknown: " + (unknown.join(", ") || "none"));
    if (unrecognized) lines.push("  Unrecognized controls: " + unrecognized);
    lines.push("  Visible step only. Later steps and server requirements are unverified.");
  }
  return lines;
}
