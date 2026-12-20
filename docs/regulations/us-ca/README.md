# California · CCPA as amended by the CPRA

```sh
./qc --demo --jurisdiction US-CA --explain
```

This checklist uses the California Privacy Protection Agency's [Civil Code compilation][code] and [Title 11 regulations][reg] effective 2026-01-01. Sources reviewed 2026-12-15. The links below open the relevant PDF pages.

The collection notice and the privacy policy have distinct roles. QUINCY recognizes visible sections labeled “Notice at Collection” or “California Notice at Collection” on the initial or signup page. Related text found only in a general policy prompts review. A direct link to the relevant policy section can also be used under [11 CCR §7012(f)][26]. The tool does not follow additional notice links or test the location and timing of a disclosure.

| Check | Legal basis | Evidence and follow-up |
| --- | --- | --- |
| Notice at collection | [11 CCR §7012(c)][25] | A readable notice section. Check whether people encounter it at or before collection. |
| Data categories | [11 CCR §7012(e)(1)][25] | Named categories in the notice. Check sensitive categories separately. |
| Collection purposes | [11 CCR §7012(e)(2)][25] | Purpose wording in the notice. Verify the purpose for each category. |
| Sale or sharing | [11 CCR §7012(e)(3)][25] | Explicit wording about sale or sharing. Check the statutory definitions and coverage of each category. |
| Retention or criteria | [11 CCR §7012(e)(4)][26] | A period or duration criterion in the notice. Review it for each category. |
| Sale or sharing opt-out | [11 CCR §7011(e)(2)(D)][23] | Opt-out wording in the privacy policy. Also check [§7013][27] for the separate notice and alternative mechanisms. |
| Know, delete, correct | [11 CCR §7011(e)(2)(A–C)][23] | Access, deletion and correction language. Check the full scope of the right to know. |
| Request methods | [11 CCR §7011(e)(3)(A)][23] | A channel for exercising rights. QUINCY never sends a request. |
| Policy update date | [11 CCR §7011(e)(4)][24] | A dated update statement. Verify the date belongs to the current policy. |
| Proportionality | [Civil Code §1798.100(c)][code] | A discrepancy involving a required input prompts review of necessity and proportionality. |

An explicit denial of **both** sale and sharing can yield **N/A** for the conditional opt-out check. Contradictory transfer evidence prompts **REVIEW**. A denial of sale alone is insufficient. Ordinary disclosure to a vendor cannot establish statutory sharing.

The checklist leaves business thresholds, residency, exceptions, category-by-category completeness and actual handling of opt-out signals unverified. No location change or California-specific browsing session is performed.

[Return to the CLI guide](../../../README.md#privacy-law-assessment)

[code]: https://cppa.ca.gov/pdf/20260101_ccpa_statute.pdf#page=3
[reg]: https://cppa.ca.gov/regulations/pdf/ccpa_statute_eff_20260101.pdf
[23]: https://cppa.ca.gov/regulations/pdf/ccpa_statute_eff_20260101.pdf#page=23
[24]: https://cppa.ca.gov/regulations/pdf/ccpa_statute_eff_20260101.pdf#page=24
[25]: https://cppa.ca.gov/regulations/pdf/ccpa_statute_eff_20260101.pdf#page=25
[26]: https://cppa.ca.gov/regulations/pdf/ccpa_statute_eff_20260101.pdf#page=26
[27]: https://cppa.ca.gov/regulations/pdf/ccpa_statute_eff_20260101.pdf#page=27
