# European Union · General Data Protection Regulation (GDPR)

```sh
./qc --demo --jurisdiction EU --explain
```

The [official text of Regulation (EU) 2016/679][law] applies from 2018-05-25 under Article 99. Sources reviewed 2026-12-15.

Article 3 governs territorial scope. Selecting EU runs the checklist against the documents seen in this visit. A choice of law in terms or the language of a page cannot determine applicability. This profile focuses on Article 13 disclosures when collecting data directly from people. It does not assess Article 14 collection from other sources.

| Check | Legal basis | Evidence and follow-up |
| --- | --- | --- |
| Controller and contact | [Art. 13(1)(a)][law] | A controller reference and a contact channel in one document. Check identity and any applicable representative. |
| Processing purposes | [Art. 13(1)(c)][law] | An explicit purpose. Verify coverage of each processing operation. |
| Legal basis | [Art. 13(1)(c)][law] | A stated ground such as consent or performance of a contract. Check the link between purpose and basis and any legitimate interests under Art. 13(1)(d). |
| Recipients | [Art. 13(1)(e)][law] | A recipient or recipient category where applicable. |
| International transfers | [Art. 13(1)(f)][law] | QUINCY looks for a transfer and an affirmative statement about safeguards or adequacy in the same or immediately following clause. Separate mentions prompt review. Verify scope and access to safeguards. |
| Retention or criteria | [Art. 13(2)(a)][law] | A period or a criterion for determining it. Verify how a period is derived if no duration is given. |
| Individual rights | [Art. 13(2)(b)][law] | Access, correction and deletion wording. Review restriction, objection and portability separately. |
| Consent withdrawal | [Art. 13(2)(c)][law] | Withdrawal wording when processing relies on consent. Check timing and impact on earlier processing. |
| Supervisory complaints | [Art. 13(2)(d)][law] | A right to complain to a regulator. A support address alone is insufficient evidence. |
| Required data | [Art. 13(2)(e)][law] | A legal or contractual obligation and consequences of withholding information. A required input alone cannot establish either. |
| Data minimization | [Art. 5(1)(c)][law] | A discrepancy involving a required field prompts review of its purpose and precision. Actual necessity stays unverified. |

The CLI recognizes selected English and Korean wording. It cannot confirm when a disclosure was shown, exceptions such as prior knowledge under Article 13(4), or the validity of a legal basis. Review translated notices separately.

[Return to the CLI guide](../../../README.md#privacy-law-assessment)

[law]: https://eur-lex.europa.eu/eli/reg/2016/679/oj/eng
