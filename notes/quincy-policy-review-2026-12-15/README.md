# Quincy policy review · 15 December 2026

Quincy found **36 of 86** confirmed disclosures when given a domain. Feeding the official policy text directly to the same analysis functions raised that to **54 of 86**. The largest gap in the signup panel was field extraction. The domain runs surfaced **9 of 34** categories that the policies associated with account creation.

[Download the 200 observations](observations.csv) to inspect the manual labels, the two outputs, the individual outcomes, links and evidence notes. These are policy text checks. No conclusion about legal compliance, actual transfers, risk severity or what a server retains follows from these rates.

## Results

| Panel and input | TP | FP | FN | TN | Excluded | False positive rate | Miss rate |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Disclosure · domain | 36 | 0 | 50 | 30 | 4 | 0/30 (0.0%) | 50/86 (58.1%) |
| Disclosure · six linked sites only | 36 | 0 | 16 | 18 | 2 | 0/18 (0.0%) | 16/52 (30.8%) |
| Disclosure · direct text | 54 | 0 | 32 | 30 | 4 | 0/30 (0.0%) | 32/86 (37.2%) |
| Signup · domain | 9 | 0 | 25 | 35 | 11 | 0/35 (0.0%) | 25/34 (73.5%) |
| Signup · direct text | 12 | 0 | 22 | 35 | 11 | 0/35 (0.0%) | 22/34 (64.7%) |

A false positive is a detected item absent from the reviewed scope. FPR = FP / (FP + TN). A miss is a present item that was not detected. FNR = FN / (TP + FN). Counts pool site–item pairs. The six linked sites are a subset of the domain runs. Keep the two panels separate because they ask different questions.

### Handling uncertainty

- The strict disclosure measure counts only `FOUND` as detected. It measures coverage. A `REVIEW` or `UNKNOWN` can be a reasonable warning while still leaving a disclosure unconfirmed.
- Of 50 domain misses, 37 were `UNKNOWN`, 3 were `REVIEW` and 10 were explicit `NOT FOUND` results. Among the 30 absent reference items, 11 were `NOT FOUND`, 18 were `UNKNOWN` and 1 was `REVIEW`. Counting all non-detections as negatives explains the low false positive rate.
- Restricting evaluation to explicit `FOUND` and `NOT FOUND` decisions covers 57 of 116 scored comparisons (49.1%). Among those decisions, FPR was 0/11 and FNR was 10/46 (21.7%). This omits the hardest cases.
- Counting `REVIEW` as a detection instead gives FPR 1/30 (3.3%) and FNR 47/86 (54.7%). The extra positive concerns a named transfer mechanism on Facebook. The inspected text described international transfers and general safeguards, without identifying a mechanism. The CLI itself flagged uncertainty.
- The reference excludes four ambiguous disclosure labels. These concern Meta’s processing basis, Signal’s retention criterion and designated contact, and the request route on DuckDuckGo. The signup panel omits three ambiguous labels and eight out-of-scope cells.

## Site results

Each fraction shows detected items divided by manually identified positives. A dash indicates no in-scope positive denominator. Click a site name for its official policy.

| Official policy | Input | Domain route | Disclosures | Direct text | Signup | Direct text |
| --- | --- | --- | ---: | ---: | ---: | ---: |
| [Facebook (Meta)](https://www.facebook.com/privacy/policy/) | `facebook.com` | linked | 5/6 | 5/6 | 3/3 | 3/3 |
| [Discord](https://discord.com/privacy) | `discord.com` | linked | 9/11 | 9/11 | 0/6 | 0/6 |
| [Dropbox](https://www.dropbox.com/privacy) | `dropbox.com` | unresolved | 0/10 | 4/10 | 0/1 | 1/1 |
| [GitHub](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement) | `github.com` | linked | 9/10 | 9/10 | 4/4 | 4/4 |
| [Naver](https://policy.naver.com/policy/privacy.html) | `naver.com` | linked | 7/11 | 7/11 | 1/7 | 1/7 |
| [Kakao corporate site](https://www.kakaocorp.com/policy/privacyPolicy/corporateSitePrivacyPolicy) | `kakao.com` | unresolved | 0/11 | 7/11 | 0/7 | 0/7 |
| [Notion](https://www.notion.com/trust/privacy-policy) | `notion.so` | unresolved | 0/9 | 7/9 | 0/3 | 3/3 |
| [Proton](https://proton.me/legal/privacy) | `proton.me` | linked | 5/10 | 5/10 | 0/2 | 0/2 |
| [Signal](https://signal.org/legal/) | `signal.org` | directory only | 0/4 | 0/4 | 1/1 | 0/1 |
| [DuckDuckGo](https://duckduckgo.com/privacy) | `duckduckgo.com` | linked | 1/4 | 1/4 | — | — |

Quincy obtained a policy for the checklist on six sites. For Dropbox, the Kakao corporate site and Notion it produced no usable policy assessment. For Signal, the combined legal page provided a signup hint, but the CLI treated the page as a directory and all checklist rows stayed unknown. Those four sites account for 34 of 50 missed disclosures. Direct text recovered 18 of the 34. The comparison changes both acquisition and rendering, so it cannot isolate the exact cause of each difference.

## Disclosure checks

A check is positive if the policy states the concept somewhere in scope, including conditional statements and regional exceptions. Every concept is counted once per site, even if several regional checklists ask similar questions. The region identifies the CLI row used for measurement. It does not assert that the law applies. For instance, the complaints check includes public Korean privacy reporting channels as evidence of a route to a privacy authority.

| Key | Quincy row | Reference criterion | Domain | Direct text |
| --- | --- | --- | ---: | ---: |
| P | EU · Processing purposes | A concrete purpose for using or collecting personal data. | 5/10 | 8/10 |
| B | EU · Legal basis | A ground explicitly tied to processing, such as consent, contract, a legal requirement or legitimate interests. A generic compliance promise alone is insufficient. | 3/7 | 3/7 |
| S | EU · Recipients | A specific outside recipient or class that may receive or access data, including service providers. | 5/10 | 8/10 |
| T | EU · International transfers | An international transfer linked to a named mechanism such as adequacy, standard clauses or a data privacy framework. | 0/4 | 0/4 |
| R | EU · Retention or criteria | At least one duration or criterion for when personal information is kept or removed. | 4/9 | 7/9 |
| A | EU · Individual rights | All three of access, correction and deletion, including equivalent user actions. Management alone does not establish correction. | 3/7 | 5/7 |
| W | EU · Consent withdrawal | An explicit option to withdraw or revoke consent. An unsubscribe option alone is insufficient. | 2/6 | 3/6 |
| C | EU · Supervisory complaints | An explicit route to contact a privacy authority or public privacy complaints body about data handling. Private arbitration alone is insufficient. | 2/7 | 3/7 |
| D | KR · Destruction method | An explicit method or irreversible result of disposal, such as shredding, permanent deletion or anonymization on deletion. | 2/3 | 2/3 |
| H | KR · Privacy contact | A named privacy role or department, such as a DPO, and a contact route. A generic contact or an EU representative alone is insufficient. | 4/6 | 6/6 |
| M | US-CA · Request methods | A practical route to exercise a privacy right, such as a request form, settings, or a specific contact channel. | 3/9 | 5/9 |
| U | US-CA · Policy update date | A publication, revision, last-update or change-announcement date for the policy. An effective date alone is insufficient. | 3/8 | 4/8 |

## Signup categories

This panel measures whether the CLI surfaced a category in an **At signup** finding from a privacy policy or the combined Signal legal directory. Terms-only findings, general collection, sharing, form fields, requiredness and risk colors are separate. The console shows at most eight findings per source. The direct pass uses all policy findings. A category can be optional, conditional or an example. Age and birth date are distinct. A username includes an account ID or a handle. An optional profile name is counted only when tied to account creation.

| Category | Domain | Direct text |
| --- | ---: | ---: |
| email | 2/8 | 4/8 |
| phone | 2/6 | 1/6 |
| name | 1/5 | 2/5 |
| username | 2/4 | 2/4 |
| password | 1/5 | 2/5 |
| birth date | 0/3 | 0/3 |
| age | 1/1 | 1/1 |
| gender | 0/2 | 0/2 |

The main DuckDuckGo policy has no general signup scope in this sample. Dropbox combines signup with upgrades and two-factor setup, so phone and name were left ambiguous. Signal’s profile name timing was also left ambiguous. The Kakao domain redirected to the corporate website. Its reference covers the registration programs listed there, not KakaoTalk. For Signal the directory match may come from the terms. The isolated privacy section did not produce that phone match.

## Facebook signup comparison

The `facebook.com` visit reached [the registration page](https://www.facebook.com/reg/) and the [Meta policy](https://www.facebook.com/privacy/policy/). These are the six comparison rows from this run. The table describes visible form markers and policy wording. The separate signup metric counts policy categories, so email and phone are distinct, and age stays separate from birth date.

| Visible field | Form | Quincy policy reading | Signal |
| --- | --- | --- | --- |
| First name | Required | Name listed, timing unclear | REVIEW |
| Last name | Required | Name listed, timing unclear | REVIEW |
| Birth date | Required | Age only (less specific) | REVIEW |
| Gender | Required | Not in signup examples | REVIEW |
| Email or phone | Required | Examples only, requirement unclear | REVIEW |
| Password | Required | Not in signup examples | REVIEW |

The overall `HIGH` label included a separate disclosure about sharing an email address with an advertiser at the user's direction. The label does not show that this browser sent an address. The rights section directs some users to a local data protection authority, but the complaints row showed `NOT FOUND`.

## Findings worth reproducing

- [Discord](https://discord.com/privacy) identifies six signup categories under account and age information. The CLI found none of those as signup disclosures. The wording puts the service name between the article and the word account. [Naver](https://policy.naver.com/policy/privacy.html) separates a registration heading from the field list. Only the account ID surfaced. Both gaps persisted in the direct pass.
- [GitHub](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement), [Discord](https://discord.com/privacy), [Dropbox](https://www.dropbox.com/privacy) and [Proton](https://proton.me/legal/privacy) describe international transfers with named mechanisms. None reached `FOUND` even with direct input. Check clauses across sentences, alternate spellings and processor tables.
- The Proton domain run selected [Proton Meet](https://meet.proton.me/join) as a signup form. A separate inspection showed a meeting start action and a distinct account-creation option. Treat this as a likely navigation error outside the two text metrics.
- For the next evaluation, first test policy discovery on the three unresolved domains and mixed legal pages. Then test branded account wording, Korean heading/list pairs and cross-border safeguards. Keep a separate set of unseen sites to measure changes after tuning.

## Method and limitations

- One domain run per site on 15 December 2026 with `./qc --jurisdiction KR,EU,US-CA --no-color <domain>`. Ten public services were chosen for a mix of English and Korean policies and product types. No accounts, credentials, submissions or location overrides were used.
- The reference was a separate reading of the official main policy, guided by headings, keyword searches and surrounding context. Facebook included expanded public highlights. Its printable version was unavailable. Naver used the official HTML read as inert text after a rendering failure. Signal was restricted to the privacy section. Linked supplements, subsequent steps, separate product policies and text outside these views were not reviewed. Absent means no qualifying wording was located in this scope.
- The direct pass used `analyzeDocument`, `extractEvidence` and `assess` on separately obtained policy bodies. It bypassed home-page discovery and used rendered text except for Naver. The CLI and direct runs were separate requests. Language, cookie state, layout, date and geolocation can change the text. The CSV retains evidence notes and statuses only, without raw pages, traffic, personal contacts or form values.
- The reference is a single, non-blinded review. There was no independent second adjudicator. These site–item pairs are correlated, and there were only 30 scored negatives for the disclosure panel. Zero observed false positives cannot establish a zero population rate. Broad category matches can also conceal errors about the exact recipient, conditions or purpose.
- Local version `0.1.0-beta.0` on Node.js `22.23.2`. Source SHA-256 `6c35db49ab5fdd3ed7f77bb9d23243499ba46caee7526d6baaab911e1be982d5` over the sorted paths relative to `src` ending in `.ts`, each followed by a null byte, file contents and another null byte.
