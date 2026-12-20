# Quincy policy retest · 17 December 2026

The CLI reached a usable privacy policy on **10 of 10 sites**, up from six. It detected all 86 previously identified disclosures and all 34 in-scope signup categories in the final run. The strict false positive count stayed at zero. **These sites were used to develop the changes.** The result measures regression coverage on the original examples. Accuracy on unseen sites remains unknown.

[Paired observations](observations.csv) · [Original review, definitions and scope](../quincy-policy-review-2026-12-15/README.md) · [Original labels](../quincy-policy-review-2026-12-15/observations.csv)

## Before and after

Each row compares 15 December with 17 December. The CLI starts with a domain. The direct check starts with separately obtained policy text. Both use the original labels and exclusions. Each pair of tests covers the same examples, so their counts should stay separate.

| Panel and input | Scored | Excluded | New TP / FP / FN / TN | False positive rate | Miss rate | Drop in miss rate |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Disclosure · CLI | 116 | 4 | 86 / 0 / 0 / 30 | 0/30 → 0/30 (0%) | 50/86 (58.1%) → 0/86 (0%) | 58.1 pp |
| Disclosure · direct | 116 | 4 | 86 / 0 / 0 / 30 | 0/30 → 0/30 (0%) | 32/86 (37.2%) → 0/86 (0%) | 37.2 pp |
| Signup · CLI | 69 | 11 | 34 / 0 / 0 / 35 | 0/35 → 0/35 (0%) | 25/34 (73.5%) → 0/34 (0%) | 73.5 pp |
| Signup · direct | 69 | 11 | 34 / 0 / 0 / 35 | 0/35 → 0/35 (0%) | 22/34 (64.7%) → 0/34 (0%) | 64.7 pp |

The false positive rate is FP / (FP + TN). The miss rate is FN / (TP + FN). Each site–item pair has equal weight. The last column uses percentage points. No previously correct scored pair became incorrect under either strict measure.

- **Disclosures** use the same 12 questions per site, covering selected EU, Korean and California checklist rows. Only `FOUND` counts as detected. The 50 previous CLI misses comprised 37 `UNKNOWN`, three `REVIEW` and ten `NOT FOUND` results.
- **Signup** counts categories in visible `At signup` findings from the privacy policy or the mixed Signal directory. The CLI shows up to eight findings per source. The direct pass uses all policy findings. The eight categories are email, phone, name, username, password, birth date, age and gender. A category can be optional or conditional. This score says nothing about requiredness or whether the browser found a form.
- **Exclusions** stay fixed at four ambiguous disclosure labels, three ambiguous signup labels and eight out-of-scope signup cells. Dropbox phone and name now appear in CLI signup findings but remain ambiguous because several account activities share the same policy wording. Signal profile name timing is also ambiguous. DuckDuckGo has no general signup category in scope. Kakao covers programs on the corporate site only.

## Uncertainty matters

Among the 30 absent disclosure labels, the new CLI reported 17 `NOT FOUND`, nine `UNKNOWN` and four `REVIEW`. Thus only 17 of the 30 negatives were explicit negative decisions. Explicit decisions on either side rose from 57/116 (49.1%) to 103/116 (88.8%). The direct check gave `NOT FOUND` where the CLI gave `UNKNOWN` on GitHub's destruction method and update date. The binary scores agree.

If a reader counts **both `FOUND` and `REVIEW` as detections**, the CLI disclosure false positive rate rises from **1/30 (3.3%) to 4/30 (13.3%)**, while its miss rate falls from **47/86 (54.7%) to 0/86**. The four reviews concern a named international transfer mechanism on [Facebook](https://www.facebook.com/privacy/policy/), [Notion](https://www.notion.com/trust/privacy-policy) and [DuckDuckGo](https://duckduckgo.com/privacy), and a designated privacy contact on Notion. Only the Facebook review appeared in the earlier domain results. Signal's designated privacy contact remains excluded. These are requests for human verification. They do not establish violations.

## Results by site

Each fraction shows detected / previously identified positives. A dash means that no signup category was in scope. Links open the official policies.

| Policy | Input | CLI disclosures | CLI signup | Direct disclosures | Direct signup |
| --- | --- | ---: | ---: | ---: | ---: |
| [Facebook (Meta)](https://www.facebook.com/privacy/policy/) | `facebook.com` | 5/6 → 6/6 | 3/3 → 3/3 | 5/6 → 6/6 | 3/3 → 3/3 |
| [Discord](https://discord.com/privacy) | `discord.com` | 9/11 → 11/11 | 0/6 → 6/6 | 9/11 → 11/11 | 0/6 → 6/6 |
| [Dropbox](https://www.dropbox.com/privacy) | `dropbox.com` | 0/10 → 10/10 | 0/1 → 1/1 | 4/10 → 10/10 | 1/1 → 1/1 |
| [GitHub](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement) | `github.com` | 9/10 → 10/10 | 4/4 → 4/4 | 9/10 → 10/10 | 4/4 → 4/4 |
| [Naver](https://policy.naver.com/policy/privacy.html) | `naver.com` | 7/11 → 11/11 | 1/7 → 7/7 | 7/11 → 11/11 | 1/7 → 7/7 |
| [Kakao corporate site](https://www.kakaocorp.com/policy/privacyPolicy/corporateSitePrivacyPolicy) | `kakao.com` | 0/11 → 11/11 | 0/7 → 7/7 | 7/11 → 11/11 | 0/7 → 7/7 |
| [Notion](https://www.notion.com/trust/privacy-policy) | `notion.so` | 0/9 → 9/9 | 0/3 → 3/3 | 7/9 → 9/9 | 3/3 → 3/3 |
| [Proton](https://proton.me/legal/privacy) | `proton.me` | 5/10 → 10/10 | 0/2 → 2/2 | 5/10 → 10/10 | 0/2 → 2/2 |
| [Signal](https://signal.org/legal/) | `signal.org` | 0/4 → 4/4 | 1/1 → 1/1 | 0/4 → 4/4 | 0/1 → 1/1 |
| [DuckDuckGo](https://duckduckgo.com/privacy) | `duckduckgo.com` | 1/4 → 4/4 | — | 1/4 → 4/4 | — |

## What changed

- **P1 · Policy discovery.** The CLI follows an explicit privacy link from a terms page when necessary, handles trust and corporate policy menus, and isolates an embedded policy using the boundaries of its heading. Dropbox, the Kakao corporate site, Notion and Signal together account for 34 recovered disclosure labels.
- **P1 · Signup disclosures.** Branded account wording, adjacent account creation sentences and Korean tables now preserve registration context. The parser keeps separate headings, lists and required or optional markers, including markers on their own lines. Discord rose from 0/6 to 6/6 and Naver from 1/7 to 7/7.
- **P1 · International transfers.** The transfer check now connects named safeguards to a local transfer statement or an explicit table heading. The four positive cases were Discord, Dropbox, GitHub and Proton. Synthetic tests also cover denials, proposals, unrelated staff and intervening subjects.
- **P2 · Rights and other disclosures.** The checks distinguish a public authority from an internal contact, conditional introductions from questions, and prevention of recovery from denial of deletion. Account controls, retention, consent, request routes and update dates have additional positive and negative tests.
- **P2 · Signup navigation.** A meeting link or a bare `/join` path no longer suffices. The [Proton](https://proton.me/legal/privacy) run did not report the meeting page as a signup form. It still found no recognizable signup form on the linked page. Both signup categories came from the policy.

### Facebook spot check

The [registration page](https://www.facebook.com/reg/) and [policy](https://www.facebook.com/privacy/policy/) again produced six required rows marked `REVIEW`. The two name fields lacked clear timing. The policy gave age for a form requesting birth date, gave email and phone as examples without a clear requirement, and left gender and password out of the detected signup examples. The policy-only panel credited email, phone and age. The public-authority check changed from `NOT FOUND` to `FOUND`. The separate international transfer row stayed at `REVIEW`.

## Reproduction and limits

1. The reference and evidence notes come from the single manual review on 15 December. The retest keeps all 200 row keys, labels and evidence notes, including the 15 exclusions. The CSV has current outputs and prior values in the `previous_*` columns. Each previous output, label and verdict was cross-checked against the original CSV.
2. Development included exploratory runs on these sites. After the last code change, 125 local unit tests and 24 browser tests passed, along with both TypeScript checks, the build and the built CLI help check. The table uses one fresh complete pass per input mode after these checks. The CLI command was `./qc --jurisdiction KR,EU,US-CA --no-color <domain>`. No account, submitted form, login, personal input or location override was used.
3. The direct pass used `analyzeDocument`, `extractEvidence` and `assess` on public policy bodies. It expanded 10 Facebook highlights, read Naver HTML as inert text and restricted Signal to its privacy section. The reference dates were present on all ten directly retrieved pages. Matching dates cannot establish identical text, layout or regional variants. The report retains no raw responses, contact details, browser storage or form values.
4. The 30 and 35 scored negatives are small, correlated samples. The review supplied examples for development and has no independent second adjudication. A correct category can still have incorrect scope, recipient, timing or conditions. Rates do not estimate overall legal compliance, risk colors, post-signup behavior, or how often an unrelated website will be misclassified. An independent sample with labels frozen before running Quincy is needed for that estimate.

Node.js `22.23.2` · Quincy `0.1.0-beta.0`

- New source SHA-256 `601808a8a3ea2854619055eeed5f06dcd27971d38cda1366fb4de8467442daf9`, using the original review's sorted TypeScript path and content convention.
- Original observations SHA-256 `76354db654bac5a5d1011f0b8f15f0f3eccbc916d0bd2528ba0d989b12d476cf`.
