# Quincy · independent check on 50 new sites

**17 December 2026 · Recommendation: defer a public npm release.** The domain command missed 308 of 495 policy disclosures and 68 of 110 signup categories. Only 27 sites produced any substantive decision in the 12 selected checklist rows. Users should verify the policy before treating a quiet result as evidence about a website.

[Reference labels and policy links](reference.csv) · [1,000 paired observations](observations.csv) · [Original criteria](../quincy-policy-review-2026-12-15/README.md) · [Prior development sample](../quincy-policy-review-2026-12-17/README.md)

## What a visitor would see

One CLI run per domain, with no substitutions for failed runs. The primary measure asks whether a visitor would see an item positively identified. A failure to return a report leaves every positive undetected. For this measure a missing output also makes no positive assertion about an absent item. The second and third rows of each panel show how this convention affects the rates.

| Panel and population | Sites | TP | FP | FN | TN | Excluded | False positive rate | Miss rate |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Disclosures · all attempts | 50 | 187 | 0 | 308 | 99 | 6 | 0/99 (0.0%) | 308/495 (62.2%) |
| Disclosures · CLI returned a report | 42 | 187 | 0 | 230 | 83 | 4 | 0/83 (0.0%) | 230/417 (55.2%) |
| Disclosures · checklist available | 27 | 187 | 0 | 91 | 44 | 2 | 0/44 (0.0%) | 91/278 (32.7%) |
| Signup · all attempts | 50 | 42 | 1 | 68 | 204 | 85 | 1/205 (0.5%) | 68/110 (61.8%) |
| Signup · CLI returned a report | 42 | 42 | 1 | 49 | 171 | 73 | 1/172 (0.6%) | 49/91 (53.8%) |
| Signup · checklist available | 27 | 38 | 1 | 21 | 111 | 45 | 1/112 (0.9%) | 21/59 (35.6%) |

- **8 home visits returned HTTP 403.** This accounts for 78 missed disclosures and 19 missed signup categories. No attempts were made to bypass site controls.
- **15 reports returned only UNKNOWN on these 12 checklist rows.** They account for 139 disclosure and 28 signup misses. One of these reports, Tumblr, still surfaced four signup categories. All-unknown output can result from discovery, fetch, rendering or evidence problems. The CLI alone cannot distinguish all causes.
- **27 reports returned at least one other checklist status**, including partial evidence. This is a coverage proxy. It does not establish that the complete intended policy loaded. Only seven of the 50 runs showed an actual form comparison. The signup metric below tests policy statements alone.

### Why a low false positive rate can mislead

| Disclosure reference | FOUND | REVIEW | UNKNOWN | NOT FOUND | CLI failed |
| --- | ---: | ---: | ---: | ---: | ---: |
| Present | 187 | 31 | 151 | 48 | 78 |
| Absent | 0 | 11 | 46 | 26 | 16 |

Only 261 of 594 scored disclosure pairs (43.9%) received an explicit positive or negative decision. **48 of the 74 scored NOT FOUND decisions (64.9%) contradicted the reviewed policy.** This is the fraction of negative decisions that were wrong. On explicit decisions alone the miss rate was 48/235 (20.4%) and the false positive rate was 0/26. Counting REVIEW as detected instead changes the overall disclosure miss rate to 277/495 (56.0%) and the false positive rate to 11/99 (11.1%). Eight of these 11 reviews involve the distinction between a contact channel and a designated privacy role.

The one scored signup false positive was age on [GitLab](https://about.gitlab.com/privacy/). Six additional detected fields had ambiguous timing on Docker, monday.com and Todoist. They remain excluded. The number of scored negatives varies by check. No negative examples existed for purposes, recipients, retention or request methods, so item-specific false positive rates for those four checks are undefined.

## How much does access to the policy matter?

Separately, a fresh browser opened each official URL directly. On 45 sites the visible text passed a basic length and policy-content check and contained the reference date. The other five comprised four HTTP 403 responses (Goodreads, Letterboxd, Medium and Wanted) and one insufficient page (Reddit). They remain in the domain benchmark. The comparison below holds the 45 sites constant.

| Panel and mode | TP | FP | FN | TN | Excluded | False positive rate | Miss rate |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Disclosures · domain | 187 | 0 | 260 | 88 | 5 | 0/88 (0.0%) | 260/447 (58.2%) |
| Disclosures · direct | 291 | 0 | 156 | 88 | 5 | 0/88 (0.0%) | 156/447 (34.9%) |
| Signup · domain | 42 | 1 | 57 | 183 | 77 | 1/184 (0.5%) | 57/99 (57.6%) |
| Signup · direct | 55 | 2 | 44 | 182 | 77 | 2/184 (1.1%) | 44/99 (44.4%) |

The direct pass recovered 106 disclosures and 19 signup categories missed by the domain runs. It lost two disclosures and six signup categories found by the CLI. Both missed 154 disclosures and 38 signup categories. These differences combine acquisition, rendering, segmentation and the CLI's display limit. Date agreement cannot establish identical page bodies. The direct pass can still miss collapsed sections.

### Examples checked against the original text

- [GitLab](https://about.gitlab.com/privacy/) states a minimum age for account eligibility. Quincy reported age collection in both modes. A synthetic minimum-age sentence reproduced the false positive.
- [Zoom](https://www.zoom.com/en/trust/privacy/privacy-statement/) describes meeting, webinar and recording registration. The direct pass counted a name as account signup data. A synthetic meeting registration reproduced the error. The domain checklist stayed unknown.
- [Pinterest](https://policy.pinterest.com/en/privacy-policy) links name, email, birthday, gender and regional phone to joining the service. Neither mode surfaced any of those five signup fields. An isolated sentence with that joining construction also failed to match.
- [Figma](https://www.figma.com/legal/privacy/) describes specific EU transfer clauses in section 6. Both modes returned REVIEW. Even after opening the policies directly, 25 of 28 confirmed transfer mechanisms went unconfirmed.
- [Watcha](https://watcha.com/ko-KR/legals/privacy) produced zero confirmed disclosures by domain and eight through direct input. [Daangn](https://privacy-policy.daangn.com/) returned just one of the four reviewed signup categories. The seven Korean sites together yielded 31/68 disclosures and 1/15 signup positives. The latter denominator spans only three services with confirmed positive examples.

## Results by check

Each false positive fraction uses the scored absent count. Each miss fraction uses the scored present count. A dash indicates a zero denominator. The last two columns have different populations.

| Check | False positives, all 50 | Misses, all 50 | Misses, 27 with checklist | Misses, 45 direct |
| --- | ---: | ---: | ---: | ---: |
| P - EU Processing purposes | — | 30/50 (60.0%) | 7/27 (25.9%) | 8/45 (17.8%) |
| B - EU Legal basis | 0/1 (0.0%) | 34/49 (69.4%) | 12/27 (44.4%) | 25/44 (56.8%) |
| S - EU Recipients | — | 26/50 (52.0%) | 3/27 (11.1%) | 6/45 (13.3%) |
| T - EU International transfers | 0/20 (0.0%) | 27/30 (90.0%) | 17/20 (85.0%) | 25/28 (89.3%) |
| R - EU Retention or criteria | — | 32/50 (64.0%) | 9/27 (33.3%) | 14/45 (31.1%) |
| A - EU Individual rights | 0/1 (0.0%) | 36/49 (73.5%) | 14/27 (51.9%) | 26/44 (59.1%) |
| W - EU Consent withdrawal | 0/9 (0.0%) | 22/38 (57.9%) | 7/23 (30.4%) | 10/34 (29.4%) |
| C - EU Supervisory complaints | 0/6 (0.0%) | 22/44 (50.0%) | 3/25 (12.0%) | 6/40 (15.0%) |
| D - KR Destruction method | 0/23 (0.0%) | 21/27 (77.8%) | 11/17 (64.7%) | 16/24 (66.7%) |
| H - KR Privacy contact | 0/19 (0.0%) | 14/31 (45.2%) | 1/18 (5.6%) | 3/29 (10.3%) |
| M - US-CA Request methods | — | 27/50 (54.0%) | 4/27 (14.8%) | 14/45 (31.1%) |
| U - US-CA Policy update date | 0/20 (0.0%) | 17/27 (63.0%) | 3/13 (23.1%) | 3/24 (12.5%) |
| email | 0/5 (0.0%) | 19/32 (59.4%) | 6/18 (33.3%) | 10/30 (33.3%) |
| phone | 0/24 (0.0%) | 7/11 (63.6%) | 3/7 (42.9%) | 5/9 (55.6%) |
| name | 0/10 (0.0%) | 16/26 (61.5%) | 3/13 (23.1%) | 8/23 (34.8%) |
| username | 0/23 (0.0%) | 8/12 (66.7%) | 2/5 (40.0%) | 6/11 (54.5%) |
| password | 0/22 (0.0%) | 12/19 (63.2%) | 5/11 (45.5%) | 7/17 (41.2%) |
| birth date | 0/37 (0.0%) | 3/4 (75.0%) | 1/2 (50.0%) | 3/3 (100.0%) |
| age | 1/43 (2.3%) | 1/3 (33.3%) | 0/1 (0.0%) | 2/3 (66.7%) |
| gender | 0/41 (0.0%) | 2/3 (66.7%) | 1/2 (50.0%) | 3/3 (100.0%) |

## Results by domain

Links go to the official policy used for the reference. Each fraction shows detections divided by confirmed positives. A dash means no in-scope positives or no usable direct result. The observations file distinguishes these cases and lists false positives.

| Domain | CLI outcome | CLI disclosures | CLI signup | Direct disclosures | Direct signup |
| --- | --- | ---: | ---: | ---: | ---: |
| [gitlab.com](https://about.gitlab.com/privacy/) | Checklist | 8/12 | 4/4 | 8/12 | 4/4 |
| [bitbucket.org](https://www.atlassian.com/legal/privacy-policy) | All unknown | 0/10 | 0/2 | 6/10 | 2/2 |
| [stackoverflow.com](https://stackoverflow.com/legal/privacy-policy) | HTTP 403 | 0/11 | 0/4 | 6/11 | 3/4 |
| [npmjs.com](https://docs.npmjs.com/policies/privacy/) | HTTP 403 | 0/8 | 0/3 | 4/8 | 0/3 |
| [vercel.com](https://vercel.com/legal/privacy-notice) | Checklist | 8/11 | 2/2 | 8/11 | 2/2 |
| [netlify.com](https://www.netlify.com/privacy/) | Checklist | 6/10 | 4/4 | 6/10 | 4/4 |
| [digitalocean.com](https://www.digitalocean.com/legal/privacy-policy) | Checklist | 8/10 | 3/3 | 8/10 | 3/3 |
| [cloudflare.com](https://www.cloudflare.com/privacypolicy/) | Checklist | 6/10 | 3/3 | 6/10 | 3/3 |
| [sentry.io](https://sentry.io/privacy/) | Checklist | 7/11 | 3/3 | 7/11 | 3/3 |
| [docker.com](https://www.docker.com/legal/privacy/) | Checklist | 6/12 | — | 6/12 | — |
| [postman.com](https://privacy.postman.com/policies/) | All unknown | 0/12 | 0/2 | 9/12 | 2/2 |
| [jetbrains.com](https://www.jetbrains.com/legal/docs/privacy/privacy/) | Checklist | 9/12 | — | 9/12 | — |
| [slack.com](https://slack.com/trust/privacy/privacy-policy) | Checklist | 5/10 | 0/3 | 5/10 | 0/3 |
| [zoom.us](https://www.zoom.com/en/trust/privacy/privacy-statement/) | All unknown | 0/11 | — | 8/11 | — |
| [asana.com](https://asana.com/terms/privacy-statement) | Checklist | 5/10 | 0/3 | 5/10 | 0/3 |
| [monday.com](https://monday.com/l/privacy/privacy-policy/) | Checklist | 5/11 | 1/1 | 5/11 | 1/1 |
| [figma.com](https://www.figma.com/legal/privacy/) | Checklist | 9/11 | 2/2 | 9/11 | 2/2 |
| [miro.com](https://miro.com/legal/privacy-policy/) | Checklist | 8/10 | 2/4 | 8/10 | 2/4 |
| [canva.com](https://www.canva.com/policies/privacy-policy/) | HTTP 403 | 0/11 | 0/1 | 6/11 | 1/1 |
| [todoist.com](https://www.todoist.com/privacy) | Checklist | 7/10 | 3/3 | 7/10 | 3/3 |
| [calendly.com](https://calendly.com/legal/privacy-notice) | Checklist | 7/10 | 0/4 | 7/10 | 0/4 |
| [airtable.com](https://www.airtable.com/company/privacy) | Checklist | 8/11 | 1/1 | 8/11 | 1/1 |
| [linear.app](https://linear.app/privacy) | Checklist | 7/9 | — | 7/9 | — |
| [basecamp.com](https://37signals.com/policies/privacy) | All unknown | 0/10 | 0/2 | 5/10 | 2/2 |
| [reddit.com](https://www.reddit.com/policies/privacy-policy) | HTTP 403 | 0/12 | 0/5 | — | — |
| [pinterest.com](https://policy.pinterest.com/en/privacy-policy) | Checklist | 6/11 | 0/5 | 6/11 | 0/5 |
| [linkedin.com](https://www.linkedin.com/legal/privacy-policy) | All unknown | 0/8 | 0/4 | 6/8 | 4/4 |
| [tiktok.com](https://www.tiktok.com/legal/page/row/privacy-policy/en) | All unknown | 0/8 | 0/1 | 6/8 | 1/1 |
| [spotify.com](https://www.spotify.com/ca-en/legal/privacy-policy/) | Checklist | 8/11 | 7/7 | 7/11 | 1/7 |
| [netflix.com](https://help.netflix.com/legal/privacy) | Checklist | 9/11 | 2/2 | 9/11 | 2/2 |
| [twitch.tv](https://legal.twitch.com/en/legal/privacy-notice/) | All unknown | 0/10 | — | 6/10 | — |
| [medium.com](https://policy.medium.com/medium-privacy-policy-f03bf92035c9) | HTTP 403 | 0/8 | 0/2 | — | — |
| [letterboxd.com](https://letterboxd.com/legal/privacy-notice/) | HTTP 403 | 0/11 | — | — | — |
| [tumblr.com](https://www.tumblr.com/privacy/en) | All unknown | 0/9 | 4/4 | 6/9 | 4/4 |
| [patreon.com](https://privacy.patreon.com/policies/en/) | All unknown | 0/11 | 0/5 | 6/11 | 0/5 |
| [goodreads.com](https://www.goodreads.com/about/privacy) | HTTP 403 | 0/7 | — | — | — |
| [wikipedia.org](https://foundation.wikimedia.org/wiki/Policy:Privacy_policy) | All unknown | 0/8 | 0/4 | 4/8 | 2/4 |
| [mozilla.org](https://www.mozilla.org/en-US/privacy/websites/) | All unknown | 0/4 | 0/1 | 0/4 | 0/1 |
| [brave.com](https://brave.com/privacy/website/) | All unknown | 0/10 | — | 6/10 | — |
| [bitwarden.com](https://bitwarden.com/privacy/) | Checklist | 5/8 | — | 5/8 | — |
| [mullvad.net](https://mullvad.net/en/help/privacy-policy) | Checklist | 4/9 | — | 4/9 | — |
| [tuta.com](https://tuta.com/privacy-policy) | Checklist | 5/9 | 0/1 | 5/9 | 0/1 |
| [eff.org](https://www.eff.org/policy) | All unknown | 0/9 | — | 6/9 | — |
| [watcha.com](https://watcha.com/ko-KR/legals/privacy) | All unknown | 0/10 | 0/7 | 8/10 | 2/7 |
| [daangn.com](https://privacy-policy.daangn.com/) | Checklist | 8/10 | 1/4 | 8/10 | 1/4 |
| [wanted.co.kr](https://help.wanted.co.kr/hc/ko/articles/65168026398489) | HTTP 403 | 0/10 | 0/4 | — | — |
| [gov.kr](https://www.gov.kr/portal/privacy) | Checklist | 7/10 | — | 7/10 | — |
| [seoul.go.kr](https://www.seoul.go.kr/helper/privacy.do) | All unknown | 0/9 | — | 8/9 | — |
| [korea.kr](https://www.korea.kr/guide/privacy.do) | Checklist | 9/10 | — | 8/10 | — |
| [kisa.or.kr](https://www.kisa.or.kr/704) | Checklist | 7/9 | — | 7/9 | — |

## Sampling and adjudication

- This is a purposive sample of 12 developer services, 12 collaboration tools, 12 community and media services, seven privacy or public-interest projects and seven Korean services. No domain from the prior 10 was included. Distinct products may share corporate parents or policy infrastructure. npm uses its own policy. Bitbucket uses Atlassian's statement and Basecamp uses 37signals' policy.
- Eligibility required a separately readable official privacy notice. Inaccessible candidates including Quora, Internet Archive, Coupang, Musinsa, Ridi and YES24 were replaced during reference selection. This may favor sites with accessible policies. The final 50 were frozen before any Quincy run on the cohort.
- Three separate AI reviewers covered the first 36 sites without access to the new outputs. The lead reviewed the remaining 14 and spot-checked the selections and ambiguous cases. Review used public policy text, section searches and context. This was an output-blind review without a second human adjudication of every item. No changes were made to the labels after seeing the runs. Reference evidence is summarized in English.
- Use the main policy in scope, including regional or conditional examples in that text. Separate product supplements and links are outside the review. Count only a named transfer mechanism linked to a transfer, all three of access/correction/deletion for individual rights, and a designated privacy role plus contact route for privacy contact. An effective date alone does not qualify as an update. The questions borrow checklist row names without assuming any statute applies.
- Signup requires a category linked to account creation. Account setup examples may include optional or conditional details. Lists covering multiple unrelated actions without timing evidence are ambiguous. A minimum age rule, newsletter, login alone or post-signup activity does not establish account creation data. Age and birth date are separate. A handle or account ID can qualify as username.
- In the reference, Y and N mean present and absent within the reviewed scope. A question mark indicates uncertain evidence (six disclosure and 61 signup labels). X marks 24 out-of-scope signup cells on EFF, the Korean policy briefing site and KISA. Together 909 of 1,000 pairs were scored. Site–item pairs are correlated. These are descriptive rates for this sample, with no estimate of legal compliance, severity, actual collection or post-signup behavior.
- [TikTok](https://www.tiktok.com/legal/page/row/privacy-policy/en) served a displayed update date of 14 January 2027, later than the test date. Its visible text was scored without assuming it was legally effective. Excluding it gives disclosure misses of 300/487 (61.6%) and signup misses of 67/109 (61.5%). The recommendation is unchanged.

## Reproduction

Run `./qc --jurisdiction KR,EU,US-CA --no-color <domain>` once per domain. The measurements used separate temporary browser sessions, two domain runs at a time with an 82-second per-process limit. No credentials, form submission, account creation, location override or sign-in were used. Public traffic exposes the visitor's network address. Saved evidence excludes raw text, traffic, form values, cookies and personal contact data.

Only FOUND counts as detected on the 12 rows. The eight signup columns take the union of visible At signup categories under Privacy policy or Policy directory, excluding terms, generic collection, form inputs and other sources. Each source displays at most eight findings. The direct pass applies `analyzeDocument`, `extractEvidence` and `assess` to the visible body after a 4.9-second wait, with a 1,400-character minimum, privacy and personal-data markers and a date check. It uses all signup findings. Pages change by time, geography, consent and browser behavior.

Join the reference to observations on site and check, using the check as the reference column name. For Y count FOUND as TP and the other outputs as FN. For N count FOUND as FP and the other outputs as TN. Exclude ? and X. For direct statistics retain only Date matched. Divide FP by FP + TN and FN by TP + FN separately for each panel. Missing outputs are non-detections for coverage, never affirmative evidence of absence.

- Version `0.1.0-beta.0` on Node.js `22.23.2`, npm `10.9.8`. Source SHA-256 `601808a8a3ea2854619055eeed5f06dcd27971d38cda1366fb4de8467442daf9` matches the 10-site retest. Hash sorted .ts paths relative to src, each followed by a null byte, file contents and another null byte.
- Frozen reference SHA-256 `648ff266185b2f033becbcf03c07f588fb3969655a958e9378f597ce9beb872a`. A second calculation in Python checked all row keys, labels, outputs, verdicts and denominators against the frozen CSV and previous cohort.

## Release decision

The 125 unit tests, 24 local browser tests, project and CLI type checks and built CLI help check passed. The offline `npm pack --ignore-scripts --dry-run --json --offline` inventory contained 24 files. All 19 JavaScript files matched an in-memory TypeScript build, relative imports were included and the two runtime dependencies were declared. No installation, registry publication or fresh-machine test was performed. This is not a dependency security audit.

The package declares `private: true`, which [npm documents as preventing publication](https://docs.npmjs.com/cli/v10/configuring-npm/package-json/#private). Keep the current setting during evaluation. A public release also needs a decision on licensing and clear package installation and browser setup instructions. The current README assumes a source checkout.

1. Separate blocked, missing and partial policy coverage from user-facing risk conclusions. Keep navigation restrictions in place. Offer an explicit public policy input for independent verification.
2. Prioritize false negative decisions, transfer mechanisms, individual rights and registration context. Test eligibility, meeting invitations, conditional examples and Korean registration tables separately.
3. Reserve this dataset for regression tests. Before release, label a fresh cohort, agree on acceptable miss and coverage limits in advance and test the actual packed CLI on clean supported environments. For now, use a controlled developer preview with source verification.
