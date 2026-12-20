# QUINCY

QUINCY checks what a website requests and transmits before you sign up. Its `qc` command observes a first visit in a fresh browser, checks the visible signup form, and reads linked terms and privacy policies for statements about data collection, sharing and jurisdiction.

## What does a website learn on a first visit?

From a checkout, use Node.js 22.18+ on the 22.x line or Node.js 24+. Install dependencies once and start the local command.

```sh
npm ci --ignore-scripts
./qc
```

At the prompt, press Enter for the demo or paste a public signup URL. You can also run `./qc --demo` or `./qc example.com`. The npm package exposes the same command as `qc` when installed on your PATH.

In the demo, a fictional store sends a visitor ID to `metrics.test` before anyone types. Its form requires a birth date even though its privacy policy marks it optional. The policy also says the store may share precise location with advertisers with consent. The demo sends neither the signup details nor a location. All demo responses come from local fixtures.

QUINCY uses a temporary Chrome profile. If Chrome is unavailable, install the fallback browser once with `npx playwright-core@1.65.0 install chromium --only-shell`. A real visit contacts the requested site and the services its page loads. The report is generated locally. HTTPS is the default for bare domains. Use public addresses and keep personal sign-in links and tokens out of the input. Entering the address at the prompt keeps it out of the shell command history.

### Reading the report

The label beside the site shows the highest review priority across first-visit observations, policy disclosures and the comparison between the form and privacy policy. Each finding includes its own label.

| Label | What triggered it |
| --- | --- |
| **HIGH** · red | Potential exposure of sensitive fields in a URL, cross-site referrer or request body. Policy signals include sales, sensitive categories, sharing identifying details or sharing with data brokers. |
| **REVIEW** · orange | Other recognized request fields, cross-site referrers with queries, persistent storage, other policy disclosures, or gaps such as unreadable request bodies and unavailable linked documents. |
| **OK** · green | No matching signals or reported errors in the checks that ran. A missing or ambiguous policy can still leave important questions open. |

Field names only suggest what a request contains. The colors prioritize findings for review. They cannot certify a site's privacy practices. Terminals with a basic color palette use yellow for REVIEW. Redirected output and `NO_COLOR=1` use plain text by default. Use `./qc --color --demo` or `./qc --no-color --demo` to override the default.

- **Privacy signals** flag nonempty fields suggesting contact details, coordinates, identifiers or credentials, query strings in cross-site referrers, and persistent cookies for external sites. Credential checks include password and token fields and selected authorization and API key headers. Only fixed category names appear in these findings.
- **HTTP responses** group responses by registrable domain, including private suffixes. External means a different site from the final page after redirects. A separate domain can serve ordinary resources such as fonts. **No observed response** marks a request attempt counted separately. Its field hints remain visible even when QUINCY cannot confirm server receipt.
- **Browser storage** shows session and persistent cookie counts across the temporary profile and the number of local storage keys on the final page. QUINCY closes the profile after each run.
- **Visible inputs** describe recognized enabled inputs in the main document. The tool reports categories and site domains, omitting form values, request values, URL paths, and cookie contents.

QUINCY observes one page through three seconds after its DOM loads, with service workers blocked. It checks URL parameters and JSON or URL-encoded request bodies up to 256 KiB. For JSON, QUINCY follows up to eight levels from the root. If deeper values are skipped, the report flags **REVIEW** and keeps any field hints already found. The results describe this visit only. Later interactions, server-side processing, retention, and sharing between servers remain unknown.

### Signup form

Run `./qc example.com` to check the first visible signup step. QUINCY checks the current page first. If necessary, it follows one public signup link found on that page. You can also supply a public registration URL directly.

QUINCY follows an eligible signup link if the current form has no recognizable fields. It checks for a recognizable form for up to 2.5 seconds after the linked page loads. A failed visit or an unrecognized signup form triggers **REVIEW**. A visible notice or privacy link can still be checked even when no fields are recognized. A page without a signup form or link and a linked check you chose to skip leave the priority unchanged.

The **Signup form** column shows **Required**, **Optional** or **Unknown** for each field. QUINCY uses HTML `required`, explicit `aria-required` values, and selected English and Korean labels and instructions. It treats an asterisk as a requirement when the form explains the symbol. Unmarked fields and conflicting markers stay **Unknown**. A single field accepting either email or phone appears as **Email or phone**. Unrecognized controls are counted without displaying their names or values.

The report covers visible, enabled fields in the main document. It skips hidden and read-only fields, checkboxes and buttons. QUINCY never types into the form, clicks through a dialog, or submits a registration. Additional fields and server validation may appear later. A required marker alone has no effect on the privacy priority.

Following a signup link exposes your IP address to the linked page and can load scripts and styles. QUINCY uses a separate temporary browser session with restricted GET requests. The first visit's cookies, traffic and storage counts stay separate. The link must stay on the same site, protocol and port. QUINCY removes common referral tags and skips credentialed links and links with other query parameters.

Use `./qc --no-check-signup example.com` to skip the linked signup page while still checking policies. Use `./qc --no-check-terms example.com` to keep the check on the initial page only.

### Signup form vs. privacy policy

When a signup form is visible, QUINCY compares its fields with the privacy policy. It prefers the policy linked from the signup step. If that check fails, it tries a different policy link from the initial page. An explicitly labeled privacy policy section on the initial page can supply the comparison when linked policies are unavailable. The comparison excludes terms of service, ordinary page copy, sales and sharing statements.

The comparison combines evidence from a linked privacy policy and its detail page. Conflicting requirements trigger **REVIEW**. If the link fails, an explicitly labeled policy on the initial page can still supply evidence. The report keeps the failed lookup visible.

Run `./qc --demo` for a local example. The table puts potential conflicts first. Narrow terminals use a stacked layout, and each signal keeps its label when colors are disabled.

```text
Signup form vs. privacy policy
  Form   · Current page
  Policy · Current page

  Field       Signup form  Privacy policy       Signal
  ──────────  ───────────  ───────────────────  ────────
  Birth date  Required     Optional at signup   [HIGH]
  Phone       Optional     No collection match  [REVIEW]
  Name        Required     Listed at signup     [MATCH]
  Email       Required     Listed at signup     [MATCH]
  Username    Unknown      Listed at signup     [MATCH]
```

| Signal | What it means for this field |
| --- | --- |
| **HIGH** · red | The form requires a field the policy calls optional or says it does not collect. |
| **REVIEW** · orange | A required field appears only in a broader collection statement or is missing from signup examples. Partial matches and differences in requirements can also trigger review. |
| **MATCH** · green | The policy mentions this field at signup, including in an example. A match can leave the requirement unclear and cannot establish that sharing the data is safe. |
| **UNKNOWN** · gray | The policy is unavailable or there is too little evidence to compare this field. |
| **INFO** · gray | The policy mentions a signup field that was absent from this step. |

Some policies give examples of what you provide when you sign up. When QUINCY finds no collection statement for a required field, it flags **REVIEW** so you can check the full wording. Examples can be incomplete. For the same omission, optional fields and fields with unclear requirements stay **UNKNOWN**. If the signup examples mention only age and the form asks for a birth date, QUINCY flags **REVIEW** because the form requests more precise information. An explicit contradiction can still trigger **HIGH**.

QUINCY treats **Email or phone** as a single choice. If the form requires one contact method and the policy gives both only as signup examples, the row shows **REVIEW** with **Examples only, requirement unclear**. QUINCY also flags a required choice if only one option appears in examples and the other is listed directly or missing. When the policy lists both options directly at signup, **MATCH** confirms coverage of both categories. The form column shows whether the site requires a choice.

An explicit requirement to provide one of two contact methods triggers **REVIEW** if the form requires both or makes the choice optional. QUINCY also flags a required choice when the policy calls each method individually optional.

If the form requires first and last names and the policy mentions collecting a name without linking it to signup, both rows show **REVIEW** with **Name listed, timing unclear**. A signup statement that lists a name covers both fields. Items listed in the policy but absent from this step are informational because they may appear later. Different wording, eligibility rules and regional variations can change the result. Check the source document before drawing conclusions.

### Policy disclosures

Run `./qc example.com` to check the site or `./qc --demo` to see a local example. QUINCY analyzes the current page, privacy policy and terms locally. It uses the documents already fetched for the jurisdiction check. It never creates an account or submits a signup form.

In a separate browser session for a linked privacy policy, QUINCY may open one collapsed data collection section. It recognizes collection headings and controls such as **Highlights** under those headings. The report marks the source with **collection section expanded** when the control opens and its visible panel gains text. The initial visit and signup form remain untouched. Use `--no-check-terms` to skip the linked documents.

```text
Policy disclosures
  Current page
    [HIGH] Sharing · precise location → advertisers (possible, with consent)
    [REVIEW] At signup · name, username, email
    [REVIEW] At signup · birth date (optional items)
```

**At signup** requires wording that links data to registration. **Account details** and **Other collection** cover account requirements and broader use of the service. Each sharing or sale signal pairs categories with recipients in the same statement or table row. **Listed recipients** identifies a separate recipient list. QUINCY leaves the categories unspecified when the document does not clearly link them to a recipient.

The check looks for selected English and Korean statements, lists and tables. It reports recognized conditions such as consent, user requests, optional fields and paid plans. A conditional disclosure can still warrant a high review priority. The sensitive categories include government IDs, biometrics, health data, precise location and payment details. A priority reflects what to examine in the document. The first-visit traffic section records what the browser actually observed.

The report shows up to eight matches per source using fixed category names. **Unknown** means no matching statement was identified. Complex exceptions, references to other sections, unfamiliar wording and incomplete documents can lead to omissions or incorrect matches. Review the original document before deciding what to provide.

**Partial analysis** marks text truncated at 800,000 characters or clauses skipped because they exceed 1,200 characters. Static analysis uses embedded and inline styles to exclude hidden passages and includes the text of native expandable sections. External stylesheets and later script changes can affect which text a visitor sees.

### Privacy law assessment

Choose one or more checklists for the same visit. Add `--explain` for the reason behind each result, the document used when available, and numbered links to the official legal sources.

```sh
./qc --demo --jurisdiction KR,EU,US-CA --explain
./qc facebook.com --jurisdiction KR
./qc facebook.com --jurisdiction EU,US-CA --explain
./qc --policy-url https://example.com/privacy --jurisdiction EU --explain
```

If the site blocks the visit or QUINCY cannot find the notice, use `--policy-url` with the site's official public HTML policy. This separate mode skips the home page, signup form and first-visit traffic report. Use a public HTTP(S) address without credentials or query parameters. Fragments are removed. The command returns a nonzero exit status if it cannot read a policy. Check that the document covers the product and region you intend to use.

| Flag value | Rules and legal references |
| --- | --- |
| `KR` | [South Korea · PIPA](docs/regulations/kr/README.md) |
| `EU` | [European Union · GDPR](docs/regulations/eu/README.md) |
| `US-CA` | [California · CCPA as amended by the CPRA](docs/regulations/us-ca/README.md) |

| Status | How to interpret it |
| --- | --- |
| **FOUND** | A document contains the signals listed for this check. Verify completeness and context. |
| **REVIEW** | Evidence is partial, contradictory, in another type of notice, or raises a question about a required field. |
| **NOT FOUND** | QUINCY found no matching wording in the inspected text. Check the original for other wording and linked notices. |
| **UNKNOWN** | Evidence, coverage, necessity or a condition triggering the duty could not be established. This includes unresolved references to a topic, such as a link to a separate retention schedule. |
| **N/A** | The California opt-out check has a narrow exception based on an explicit denial of both sale and sharing. |

The selection changes the questions QUINCY asks locally. It does not change your location, select a regional version of the site, contact regulators or infer applicable law from the terms. Each profile covers selected disclosures. A site's legal obligations and actual practices remain unverified. The individual checklist results are separate from the first-visit priority. A missing, unreadable or partial policy triggers a coverage warning during assessment. This warning describes the limits of the check.

The check uses recognized English and Korean privacy statements, labeled inline notices and visible signup comparisons. Generic page text and terms of service are excluded. Skipped, unavailable or partial documents can leave gaps. For a local example use `--demo`. Omitting `--jurisdiction` keeps the standard report.

### Jurisdiction

The report separates **governing law** (which law the document names) from **courts / venue** (where it says disputes may be heard). The demo names British Columbia, Canada and the courts in Vancouver. Each result identifies the document it came from. Jurisdiction has no effect on the privacy priority.

Enter a domain at the prompt or pass it directly. QUINCY automatically looks for terms and privacy links on the page, including links inside a policy directory. To limit the check to the initial page, add `--no-check-terms`. The older `--check-terms` flag still works.

```sh
./qc facebook.com
./qc --no-check-terms facebook.com
```

After closing the first visit, QUINCY checks up to one terms document and one privacy policy. It can follow one additional level of links from a directory. It uses links on the site, skips credentials and unrecognized query parameters, and removes fragments and common referral tags. Document links and redirects must stay on the same site, protocol and port. The report shows conventional public document URLs and limits other sources to the hostname.

On conventional privacy links QUINCY also removes `trk`. A redirect on the same origin and the same `/privacy.do` path may select the website edition with exactly `?type=www`. The report omits this selector. A script-rendered policy may switch the displayed path to a localized privacy route in the same document.

These checks make additional network requests that expose your IP address. QUINCY first reads static HTML up to 2 MiB per document without browser cookies or a referrer. For scripted pages with little text or a recognized collapsed collection section, QUINCY tries a separate, temporary browser session. It allows GET requests for the document, same-origin data and scripts, and scripts from origins already used for scripts during the first visit. The session can set its own cookies. Its traffic and storage stay separate from the first visit's results.

The check recognizes selected English and Korean clauses and place names. **Unknown** means QUINCY could not identify an explicit clause. It never infers the answer from a domain, company address, server location or data storage region. Some documents require sign-in, unsupported requests or a different site. You can also pass a public document URL directly to `./qc`.

Check the original text for exceptions based on residence, customer type or dispute. QUINCY cannot determine which rules apply to you personally.

### Source and licensing

Every report includes the site's own statements about its implementation, recognized license names, and links to source repositories. The demo has a site that declares its code open source under MIT and its page content under CC BY 4.0.

QUINCY reads rendered English and Korean notices, license links, and selected structured metadata on the current page. It distinguishes explicit website source links from linked projects, which might be libraries or other software. A `rel="license"` link generally describes the page content. Missing or conflicting evidence leaves the implementation status unknown. The privacy priority is independent of these notices.

To look up a linked repository, run `./qc --check-repo example.com` with the address you want to inspect. This optional check sends the linked owner and repository name to GitHub's public API. It prefers a link explicitly labeled as the site's source and skips ambiguous matches. The result describes the repository's visibility and detected license. The code running on the server may differ.

## Other experiments in the source repository

The packaged `qc` command covers website visits. The following experiments and research notes are available in the repository.

### What travels with a picture?

Suppose you attach a picture of an envelope to a public bug report. Could someone locate the camera from that file? Open the two example JPEGs and see what you can tell by looking at them. [Plain copy](examples/metadata/plain.jpg) · [Tagged copy](examples/metadata/tagged.jpg)

Run the comparison after installing dependencies.

```sh
npm run metadata
```

The experiment decodes both JPEGs and compares every pixel. It then reads three EXIF fields embedded in the files. Both copies show the same envelope. An extra 216 bytes in the tagged copy record a GPS position, a camera clock reading, and a camera model. All three values were invented for this experiment.

Those tags let a photo library organize pictures by place and time. A recipient who gets the tagged file can read the same clues. A developer deciding what to keep in a bug report might need the camera model to reproduce an issue while having little use for the coordinates.

To check a local JPEG of up to 32 MiB, run `npm run metadata -- "/path/to/photo.jpg"`. This mode reports the presence of the three fields and keeps their values private. **Incomplete** indicates partial or invalid GPS data. An EXIF parsing failure stops the report. “Not found” applies only to the selected EXIF fields. Other metadata and the image itself can contain identifying details.

### Inspect a request capture

The example uses fictional data and runs locally.

```sh
node src/inspect.ts examples/profile.har
```

In the example, a `POST` to `https://api.example.test` carries a `locale` query parameter, a `session` cookie, and the JSON fields `displayName` and `email`. The report shows names so you can ask, for example, why an operation to change a display name also sends an email address.

To inspect your application, open the Network panel in Chrome DevTools, perform one action, and export the recorded requests as a sanitized HAR. Pass the file path to the same command. Chrome's sanitized export omits sensitive headers such as `Cookie` and `Authorization`, so an empty list only describes what the file contains. [Chrome DevTools HAR export](https://developer.chrome.com/docs/devtools/network/reference/#save-as-har)

The CLI accepts up to 16 MiB from a local file or standard input (`-`) and prints one JSON report to standard output. Each entry lists the method, destination origin, header names, cookie names, query parameter names, and top-level JSON or form fields. URL paths and field values stay out of the report. Origins and field names themselves can contain identifiers. A null `body` means the archive supplied no post data. A null `fields` means the tool could not enumerate the body's fields. Non-HTTP entries are counted separately.

To work on the CLI, run `npm ci`, then `npm run typecheck` and `npm test`. With Chrome or Chromium installed, run `npm run test:browser` to exercise policy discovery and first-visit isolation against a local test server.

## Research notes

- [Can a few known locations single out one person's movements after names are removed?](notes/mobility-traces.md) Two studies of mobile phone records examine how the timing of location observations affects the answer.

## Open questions

- **Request payloads** — When a user updates one profile field, which other fields does the client send along with it?
- **On-device processing** — When an app organizes photos on the device, what information reaches its servers through backups and crash reports?

## Adding a note

Copy the template into a new file under `notes/` and use the question you want to answer as the title. Link to the original research, identify the relevant figure or section, and explain what you take from the evidence. End with an open design question and add the note to the list above. [Research note template](notes/TEMPLATE.md)

Use fictional records for worked examples. When discussing research involving real participants, cite published studies and their aggregate findings.
