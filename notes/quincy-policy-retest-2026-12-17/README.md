# Quincy · P1 regression results on the same 50 sites

**17 December 2026 · Keep public release on hold.** The domain command detected 279 of 495 policy disclosures and 61 of 110 signup categories. It missed 216 and 49 respectively. 33 sites produced at least one checklist result other than UNKNOWN. A quiet report still requires checking the official notice.

[Paired results for all 1,000 items](observations.csv) · [Frozen policy labels and sources](../quincy-policy-holdout-2026-12-17/reference.csv) · [Previous evaluation](../quincy-policy-holdout-2026-12-17/README.md)

## Main result

The same 50 domains, 12 policy checks and eight signup categories were scored against the original labels. A domain failure counts as no detection. Only FOUND or a displayed signup category counts as a positive. Differences are in percentage points, calculated before rounding.

| Panel | Before FPR | After FPR | Δ FPR | Before miss rate | After miss rate | Δ misses |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Disclosures | 0/99 (0.0%) | 0/99 (0.0%) | 0.0 pp | 308/495 (62.2%) | 216/495 (43.6%) | -18.6 pp |
| Signup | 1/205 (0.5%) | 0/205 (0.0%) | -0.5 pp | 68/110 (61.8%) | 49/110 (44.5%) | -17.3 pp |

| Change on a scored pair | Disclosures | Signup |
| --- | ---: | ---: |
| FN → TP | 99 | 22 |
| TP → FN | 7 | 3 |
| FP → TN | 0 | 1 |
| TN → FP | 0 | 0 |

All 10 lost positives came from [Todoist](https://www.todoist.com/privacy), with seven disclosures and three signup fields. The measured CLI reported an unavailable policy. A separate unscored check found the expected official link and read it successfully. The direct pass also found those items. The precise reason for the earlier failure is unknown. Both observations are kept separate from the domain score.

## Coverage and error counts

| Population | Panel | Sites | TP | FP | FN | TN | Excluded | FPR | Miss rate |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Before | Disclosures | 50 | 187 | 0 | 308 | 99 | 6 | 0.0% | 62.2% |
| Before | Signup | 50 | 42 | 1 | 68 | 204 | 85 | 0.5% | 61.8% |
| After | Disclosures | 50 | 279 | 0 | 216 | 99 | 6 | 0.0% | 43.6% |
| After | Signup | 50 | 61 | 0 | 49 | 205 | 85 | 0.0% | 44.5% |
| Report returned · after | Disclosures | 42 | 279 | 0 | 138 | 83 | 4 | 0.0% | 33.1% |
| Report returned · after | Signup | 42 | 61 | 0 | 30 | 172 | 73 | 0.0% | 33.0% |
| Checklist available · after | Disclosures | 33 | 279 | 0 | 52 | 62 | 3 | 0.0% | 15.7% |
| Checklist available · after | Signup | 33 | 57 | 0 | 11 | 134 | 62 | 0.0% | 16.2% |
| Only UNKNOWN · after | Disclosures | 9 | 0 | 0 | 86 | 21 | 1 | 0.0% | 100.0% |
| Only UNKNOWN · after | Signup | 9 | 4 | 0 | 19 | 38 | 11 | 0.0% | 82.6% |
| CLI failure · after | Disclosures | 8 | 0 | 0 | 78 | 16 | 2 | 0.0% | 100.0% |
| CLI failure · after | Signup | 8 | 0 | 0 | 19 | 33 | 12 | 0.0% | 100.0% |

Checklist availability rose from 27 to 33 domains. The denominator for a miss is TP + FN. The denominator for a false positive is FP + TN. Negative reference items without any output count as TN under this convention, so low FPR alone cannot establish accuracy. The report-returned and checklist-available rows show the impact of lost coverage.

- Newly available checklists — [postman.com](https://privacy.postman.com/policies/), [linkedin.com](https://www.linkedin.com/legal/privacy-policy), [patreon.com](https://privacy.patreon.com/policies/en/), [mozilla.org](https://www.mozilla.org/en-US/privacy/websites/), [brave.com](https://brave.com/privacy/website/), [eff.org](https://www.eff.org/policy), [seoul.go.kr](https://www.seoul.go.kr/helper/privacy.do).
- Previously available checklists lost — [todoist.com](https://www.todoist.com/privacy).
- CLI failures — stackoverflow.com (HTTP 403), npmjs.com (HTTP 403), canva.com (HTTP 403), reddit.com (HTTP 403), medium.com (HTTP 403), letterboxd.com (HTTP 403), goodreads.com (HTTP 403), wanted.co.kr (HTTP 403).
- No eligible policy source detected — [bitbucket.org](https://www.atlassian.com/legal/privacy-policy), [tiktok.com](https://www.tiktok.com/legal/page/row/privacy-policy/en), [twitch.tv](https://legal.twitch.com/en/legal/privacy-notice/), [wikipedia.org](https://foundation.wikimedia.org/wiki/Policy:Privacy_policy), [watcha.com](https://watcha.com/ko-KR/legals/privacy).
- Policy unavailable or unrecognized — [zoom.us](https://www.zoom.com/en/trust/privacy/privacy-statement/), [todoist.com](https://www.todoist.com/privacy), [basecamp.com](https://37signals.com/policies/privacy), [tumblr.com](https://www.tumblr.com/privacy/en).
- Partial policy coverage identified — [vercel.com](https://vercel.com/legal/privacy-notice), [asana.com](https://asana.com/terms/privacy-statement).

All 12 checklist rows were UNKNOWN on 9 returned reports. They can still surface signup findings. The 8 failed visits and 9 all-unknown reports account for 164 of 216 disclosure misses. The CLI showed an actual signup form comparison on 7 sites. The signup score concerns policy statements about registration. It cannot measure form completeness, submission or actual collection.

## Can a reader trust NOT FOUND?

| Policy reference | FOUND | REVIEW | UNKNOWN | NOT FOUND | CLI failed |
| --- | ---: | ---: | ---: | ---: | ---: |
| Present · before | 187 | 31 | 151 | 48 | 78 |
| Absent · before | 0 | 11 | 46 | 26 | 16 |
| Present · after | 279 | 14 | 110 | 14 | 78 |
| Absent · after | 0 | 14 | 36 | 33 | 16 |

Of the 48 incorrect NOT FOUND outcomes in the baseline, 23 became FOUND, 0 became REVIEW, 13 became UNKNOWN, 12 remained NOT FOUND and 0 had a failed visit. Only the first group reduces the strict miss rate on these items.

| Run | Wrong NOT FOUND | Explicit decisions | Explicit FNR | Explicit FPR | FNR incl. REVIEW | FPR incl. REVIEW |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Before | 48/74 (64.9%) | 261/594 (43.9%) | 48/235 (20.4%) | 0/26 (0.0%) | 277/495 (56.0%) | 11/99 (11.1%) |
| After | 14/47 (29.8%) | 326/594 (54.9%) | 14/293 (4.8%) | 0/33 (0.0%) | 202/495 (40.8%) | 14/99 (14.1%) |

Wrong NOT FOUND divides contradicted negatives by all scored NOT FOUND decisions. Explicit decisions count only FOUND and NOT FOUND. The last two columns count REVIEW as a positive across all attempts. Under that definition the false positive rate increased from 11.1% to 14.1%. This includes incomplete evidence, such as a contact channel without an identified privacy role.

## Comparisons with identical denominators

| Matched sample | Sites | Panel | TP before → after | FP before → after | Before miss rate | After miss rate | Change |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Report in both runs | 42 | Disclosures | 187 → 279 | 0 → 0 | 230/417 (55.2%) | 138/417 (33.1%) | -22.1 pp |
| Report in both runs | 42 | Signup | 42 → 61 | 1 → 0 | 49/91 (53.8%) | 30/91 (33.0%) | -20.9 pp |
| Checklist in both runs | 26 | Disclosures | 180 → 225 | 0 → 0 | 88/268 (32.8%) | 43/268 (16.0%) | -16.8 pp |
| Checklist in both runs | 26 | Signup | 35 → 51 | 1 → 0 | 21/56 (37.5%) | 5/56 (8.9%) | -28.6 pp |
| Direct policy in both runs | 44 | Disclosures | 284 → 350 | 0 → 0 | 153/437 (35.0%) | 87/437 (19.9%) | -15.1 pp |
| Direct policy in both runs | 44 | Signup | 55 → 73 | 2 → 0 | 44/99 (44.4%) | 26/99 (26.3%) | -18.2 pp |
| Domain on direct sample | 44 | Disclosures | 180 → 269 | 0 → 0 | 257/437 (58.8%) | 168/437 (38.4%) | -20.4 pp |
| Domain on direct sample | 44 | Signup | 42 → 61 | 1 → 0 | 57/99 (57.6%) | 38/99 (38.4%) | -19.2 pp |
| Korean services | 7 | Disclosures | 31 → 48 | 0 → 0 | 37/68 (54.4%) | 20/68 (29.4%) | -25.0 pp |
| Korean services | 7 | Signup | 1 → 4 | 0 → 0 | 14/15 (93.3%) | 11/15 (73.3%) | -20.0 pp |

Each row uses the same sites before and after. Direct analysis checked the official policy in a fresh browser. The comparison keeps only pages with a compatible date in both runs. Exclusions from the direct comparison — reddit.com (unreadable), medium.com (http403), letterboxd.com (http403), goodreads.com (http403), wanted.co.kr (http403), gov.kr (Error). They remain in the full domain results. The direct pass uses visible body text. It does not use the new `--policy-url` option or replace any domain result. Date agreement cannot establish identical document versions.

## Regression cases

Fractions count recognized positive items out of all confirmed positives in that panel. NO OUTPUT means the category did not appear. The frozen reference treats the GitLab minimum age and Zoom meeting name as absent from account creation data.

| Case | Check | Domain before → after | Direct before → after |
| --- | --- | --- | --- |
| [gitlab.com](https://about.gitlab.com/privacy/) | Age threshold · age | FOUND → NO OUTPUT | FOUND → NO OUTPUT |
| [zoom.us](https://www.zoom.com/en/trust/privacy/privacy-statement/) | Meeting registration · name | NO OUTPUT → NO OUTPUT | FOUND → NO OUTPUT |
| [pinterest.com](https://policy.pinterest.com/en/privacy-policy) | Joining a service | 0/5 → 5/5 | 0/5 → 5/5 |
| [daangn.com](https://privacy-policy.daangn.com/) | Korean registration fields | 1/4 → 4/4 | 1/4 → 4/4 |
| [watcha.com](https://watcha.com/ko-KR/legals/privacy) | Korean signup tables | 0/7 → 0/7 | 2/7 → 4/7 |
| [cloudflare.com](https://www.cloudflare.com/privacypolicy/) | Conditional contact details · phone | FOUND → FOUND | FOUND → FOUND |
| [asana.com](https://asana.com/terms/privacy-statement) | Account creation list | 0/3 → 3/3 | 0/3 → 3/3 |
| [sentry.io](https://sentry.io/privacy/) | Retention criterion | FOUND → FOUND | FOUND → FOUND |
| [figma.com](https://www.figma.com/legal/privacy/) | Transfer safeguards | REVIEW → FOUND | REVIEW → FOUND |
| [postman.com](https://privacy.postman.com/policies/) | Script-rendered policy | 0/12 → 11/12 | 9/12 → 11/12 |
| [seoul.go.kr](https://www.seoul.go.kr/helper/privacy.do) | Website edition redirect | 0/9 → 9/9 | 8/9 → 9/9 |

Of the 14 contradicted NOT FOUND results, 12 persisted and two appeared on newly covered sites. For example, [GitLab](https://about.gitlab.com/privacy/) still missed the destruction method and [Calendly](https://calendly.com/legal/privacy-notice) still missed retention criteria. The new misses concerned request methods on LinkedIn and Brave. The original notes document the evidence used to label each notice.

## Accuracy by check

The denominator in the second column is the number of scored negatives. The third uses scored positives. Only the domain command is scored here.

| Check | FP before → after / absent | FN before → after / present | Before miss rate | After miss rate | Change |
| --- | ---: | ---: | ---: | ---: | ---: |
| P - EU Processing purposes | — | 30 → 21 / 50 | 60.0% | 42.0% | -18.0 pp |
| B - EU Legal basis | 0 → 0 / 1 | 34 → 21 / 49 | 69.4% | 42.9% | -26.5 pp |
| S - EU Recipients | — | 26 → 20 / 50 | 52.0% | 40.0% | -12.0 pp |
| T - EU International transfers | 0 → 0 / 20 | 27 → 15 / 30 | 90.0% | 50.0% | -40.0 pp |
| R - EU Retention or criteria | — | 32 → 23 / 50 | 64.0% | 46.0% | -18.0 pp |
| A - EU Individual rights | 0 → 0 / 1 | 36 → 25 / 49 | 73.5% | 51.0% | -22.4 pp |
| W - EU Consent withdrawal | 0 → 0 / 9 | 22 → 17 / 38 | 57.9% | 44.7% | -13.2 pp |
| C - EU Supervisory complaints | 0 → 0 / 6 | 22 → 17 / 44 | 50.0% | 38.6% | -11.4 pp |
| D - KR Destruction method | 0 → 0 / 23 | 21 → 13 / 27 | 77.8% | 48.1% | -29.6 pp |
| H - KR Privacy contact | 0 → 0 / 19 | 14 → 9 / 31 | 45.2% | 29.0% | -16.1 pp |
| M - US-CA Request methods | — | 27 → 22 / 50 | 54.0% | 44.0% | -10.0 pp |
| U - US-CA Policy update date | 0 → 0 / 20 | 17 → 13 / 27 | 63.0% | 48.1% | -14.8 pp |
| email | 0 → 0 / 5 | 19 → 14 / 32 | 59.4% | 43.8% | -15.6 pp |
| phone | 0 → 0 / 24 | 7 → 3 / 11 | 63.6% | 27.3% | -36.4 pp |
| name | 0 → 0 / 10 | 16 → 13 / 26 | 61.5% | 50.0% | -11.5 pp |
| username | 0 → 0 / 23 | 8 → 7 / 12 | 66.7% | 58.3% | -8.3 pp |
| password | 0 → 0 / 22 | 12 → 8 / 19 | 63.2% | 42.1% | -21.1 pp |
| birth date | 0 → 0 / 37 | 3 → 2 / 4 | 75.0% | 50.0% | -25.0 pp |
| age | 1 → 0 / 43 | 1 → 1 / 3 | 33.3% | 33.3% | 0.0 pp |
| gender | 0 → 0 / 41 | 2 → 1 / 3 | 66.7% | 33.3% | -33.3 pp |

## Site-level changes

Links go to the frozen official reference URLs. They may differ from the page found by the CLI. Hits show previous → current true positives over confirmed positives. Available includes partial evidence.

| Official notice | Domain before | Domain after | Disclosure hits | Signup hits | Direct date matched twice |
| --- | ---: | ---: | ---: | ---: | ---: |
| [gitlab.com](https://about.gitlab.com/privacy/) | Available | Available | 8 → 9 / 12 | 4 → 4 / 4 | Yes |
| [bitbucket.org](https://www.atlassian.com/legal/privacy-policy) | All unknown | All unknown | 0 → 0 / 10 | 0 → 0 / 2 | Yes |
| [stackoverflow.com](https://stackoverflow.com/legal/privacy-policy) | HTTP 403 | HTTP 403 | 0 → 0 / 11 | 0 → 0 / 4 | Yes |
| [npmjs.com](https://docs.npmjs.com/policies/privacy/) | HTTP 403 | HTTP 403 | 0 → 0 / 8 | 0 → 0 / 3 | Yes |
| [vercel.com](https://vercel.com/legal/privacy-notice) | Available | Available | 8 → 9 / 11 | 2 → 2 / 2 | Yes |
| [netlify.com](https://www.netlify.com/privacy/) | Available | Available | 6 → 8 / 10 | 4 → 4 / 4 | Yes |
| [digitalocean.com](https://www.digitalocean.com/legal/privacy-policy) | Available | Available | 8 → 10 / 10 | 3 → 3 / 3 | Yes |
| [cloudflare.com](https://www.cloudflare.com/privacypolicy/) | Available | Available | 6 → 8 / 10 | 3 → 3 / 3 | Yes |
| [sentry.io](https://sentry.io/privacy/) | Available | Available | 7 → 8 / 11 | 3 → 3 / 3 | Yes |
| [docker.com](https://www.docker.com/legal/privacy/) | Available | Available | 6 → 7 / 12 | — | Yes |
| [postman.com](https://privacy.postman.com/policies/) | All unknown | Available | 0 → 11 / 12 | 0 → 2 / 2 | Yes |
| [jetbrains.com](https://www.jetbrains.com/legal/docs/privacy/privacy/) | Available | Available | 9 → 10 / 12 | — | Yes |
| [slack.com](https://slack.com/trust/privacy/privacy-policy) | Available | Available | 5 → 9 / 10 | 0 → 3 / 3 | Yes |
| [zoom.us](https://www.zoom.com/en/trust/privacy/privacy-statement/) | All unknown | All unknown | 0 → 0 / 11 | — | Yes |
| [asana.com](https://asana.com/terms/privacy-statement) | Available | Available | 5 → 7 / 10 | 0 → 3 / 3 | Yes |
| [monday.com](https://monday.com/l/privacy/privacy-policy/) | Available | Available | 5 → 9 / 11 | 1 → 1 / 1 | Yes |
| [figma.com](https://www.figma.com/legal/privacy/) | Available | Available | 9 → 11 / 11 | 2 → 2 / 2 | Yes |
| [miro.com](https://miro.com/legal/privacy-policy/) | Available | Available | 8 → 10 / 10 | 2 → 4 / 4 | Yes |
| [canva.com](https://www.canva.com/policies/privacy-policy/) | HTTP 403 | HTTP 403 | 0 → 0 / 11 | 0 → 0 / 1 | Yes |
| [todoist.com](https://www.todoist.com/privacy) | Available | All unknown | 7 → 0 / 10 | 3 → 0 / 3 | Yes |
| [calendly.com](https://calendly.com/legal/privacy-notice) | Available | Available | 7 → 9 / 10 | 0 → 0 / 4 | Yes |
| [airtable.com](https://www.airtable.com/company/privacy) | Available | Available | 8 → 8 / 11 | 1 → 1 / 1 | Yes |
| [linear.app](https://linear.app/privacy) | Available | Available | 7 → 8 / 9 | — | Yes |
| [basecamp.com](https://37signals.com/policies/privacy) | All unknown | All unknown | 0 → 0 / 10 | 0 → 0 / 2 | Yes |
| [reddit.com](https://www.reddit.com/policies/privacy-policy) | HTTP 403 | HTTP 403 | 0 → 0 / 12 | 0 → 0 / 5 | No |
| [pinterest.com](https://policy.pinterest.com/en/privacy-policy) | Available | Available | 6 → 6 / 11 | 0 → 5 / 5 | Yes |
| [linkedin.com](https://www.linkedin.com/legal/privacy-policy) | All unknown | Available | 0 → 7 / 8 | 0 → 4 / 4 | Yes |
| [tiktok.com](https://www.tiktok.com/legal/page/row/privacy-policy/en) | All unknown | All unknown | 0 → 0 / 8 | 0 → 0 / 1 | Yes |
| [spotify.com](https://www.spotify.com/ca-en/legal/privacy-policy/) | Available | Available | 8 → 10 / 11 | 7 → 7 / 7 | Yes |
| [netflix.com](https://help.netflix.com/legal/privacy) | Available | Available | 9 → 11 / 11 | 2 → 2 / 2 | Yes |
| [twitch.tv](https://legal.twitch.com/en/legal/privacy-notice/) | All unknown | All unknown | 0 → 0 / 10 | — | Yes |
| [medium.com](https://policy.medium.com/medium-privacy-policy-f03bf92035c9) | HTTP 403 | HTTP 403 | 0 → 0 / 8 | 0 → 0 / 2 | No |
| [letterboxd.com](https://letterboxd.com/legal/privacy-notice/) | HTTP 403 | HTTP 403 | 0 → 0 / 11 | — | No |
| [tumblr.com](https://www.tumblr.com/privacy/en) | All unknown | All unknown | 0 → 0 / 9 | 4 → 4 / 4 | Yes |
| [patreon.com](https://privacy.patreon.com/policies/en/) | All unknown | Available | 0 → 8 / 11 | 0 → 0 / 5 | Yes |
| [goodreads.com](https://www.goodreads.com/about/privacy) | HTTP 403 | HTTP 403 | 0 → 0 / 7 | — | No |
| [wikipedia.org](https://foundation.wikimedia.org/wiki/Policy:Privacy_policy) | All unknown | All unknown | 0 → 0 / 8 | 0 → 0 / 4 | Yes |
| [mozilla.org](https://www.mozilla.org/en-US/privacy/websites/) | All unknown | Available | 0 → 3 / 4 | 0 → 0 / 1 | Yes |
| [brave.com](https://brave.com/privacy/website/) | All unknown | Available | 0 → 7 / 10 | — | Yes |
| [bitwarden.com](https://bitwarden.com/privacy/) | Available | Available | 5 → 7 / 8 | — | Yes |
| [mullvad.net](https://mullvad.net/en/help/privacy-policy) | Available | Available | 4 → 7 / 9 | — | Yes |
| [tuta.com](https://tuta.com/privacy-policy) | Available | Available | 5 → 5 / 9 | 0 → 0 / 1 | Yes |
| [eff.org](https://www.eff.org/policy) | All unknown | Available | 0 → 9 / 9 | — | Yes |
| [watcha.com](https://watcha.com/ko-KR/legals/privacy) | All unknown | All unknown | 0 → 0 / 10 | 0 → 0 / 7 | Yes |
| [daangn.com](https://privacy-policy.daangn.com/) | Available | Available | 8 → 10 / 10 | 1 → 4 / 4 | Yes |
| [wanted.co.kr](https://help.wanted.co.kr/hc/ko/articles/65168026398489) | HTTP 403 | HTTP 403 | 0 → 0 / 10 | 0 → 0 / 4 | No |
| [gov.kr](https://www.gov.kr/portal/privacy) | Available | Available | 7 → 10 / 10 | — | No |
| [seoul.go.kr](https://www.seoul.go.kr/helper/privacy.do) | All unknown | Available | 0 → 9 / 9 | — | Yes |
| [korea.kr](https://www.korea.kr/guide/privacy.do) | Available | Available | 9 → 10 / 10 | — | Yes |
| [kisa.or.kr](https://www.kisa.or.kr/704) | Available | Available | 7 → 9 / 9 | — | Yes |

## Scope and reproduction

This is a regression sample. The previous results and a development run on the same sample informed the fixes. None of the reference labels or URLs changed. A fresh, independently labeled sample is still needed to estimate out-of-sample performance. The English and Korean wording rules are heuristic. Consent screens, server responses, geography and time can change the evidence. The comparison does not assess legal compliance.

- Run `./qc --jurisdiction KR,EU,US-CA --no-color <domain>` once per domain per evaluated version. The final measurement uses two concurrent CLI processes and an 82-second limit per process. No substitution or selective rerun contributed to the final score. Intermediate debugging runs were excluded.
- Read the 12 named checklist rows and take the union of visible `At signup` findings under `Privacy policy` or `Policy directory`. Each source displays up to eight findings. Exclude terms, generic collection, inputs and unrelated signup activity.
- For the separate direct pass, use a fresh browser context for each frozen official URL. Read the visible body after 4.9 seconds. Require at least 1,400 characters, privacy and personal-data markers and a match to the reference date. Apply `analyzeDocument`, `extractEvidence` and `assess` to the body, using all signup findings. Only date-matched rows are scored.
- Join the two CSV files on site and check, using check as the column name in the reference. Before columns mirror the original observations. For Y, count FOUND as TP and all other outputs as FN. For N, count FOUND as FP and all other outputs as TN. Exclude ? and X. This leaves 594 policy and 315 signup pairs. A dash means there is no relevant denominator. No scored negatives exist for purposes, recipients, retention or request methods. Zero observed false positives cannot establish a zero population error rate.
- The original sample includes a future-dated TikTok notice as described in the [baseline methodology](../quincy-policy-holdout-2026-12-17/README.md#sampling-and-adjudication). No changes were made to its labels. Observations across checks on the same site are correlated.
- All measurements use public pages without signing in, entering personal data or submitting forms. The saved observations contain only check results, public hostnames, coverage indicators, lengths and limited error codes. The browser can expose its IP address to visited services.

### Verification

Node.js 22.23.2, Quincy 0.1.0-beta.0. The 141 unit tests and 29 local browser tests passed. Project and CLI TypeScript checks, a build and the built CLI help check passed. A separate Python calculation verified the 1,000 keys, frozen labels, before and after verdicts, and denominators. Source hashes use sorted TypeScript paths relative to src, each followed by a null byte, file contents and another null byte.

| SHA-256 input | Digest |
| --- | --- |
| Previous src | `601808a8a3ea2854619055eeed5f06dcd27971d38cda1366fb4de8467442daf9` |
| Current src | `1247720958978cb6dec69982c7857a000a7fb48404ca942bea1f936bce9b2390` |
| Frozen reference | `648ff266185b2f033becbcf03c07f588fb3969655a958e9378f597ce9beb872a` |
| Previous observations | `13112c83512ff15ae39577e0e803d6b9951a02ab0e3a55275ad7e36d662e9ce9` |
