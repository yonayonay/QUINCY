import type { Regulation } from "./types.ts";

const url = "https://eur-lex.europa.eu/eli/reg/2016/679/oj/eng";

export const gdpr: Regulation = {
  region: "European Union", name: "GDPR", effective: "2018-05-25", reviewed: "2026-12-15",
  rules: [
    {
      title: "Controller and contact", reference: "Art. 13(1)(a)", url, all: ["controller", "contact"],
      guidance: "Check who controls the data, how to reach them and any relevant representative.",
    },
    {
      title: "Processing purposes", reference: "Art. 13(1)(c)", url, all: ["purpose"],
      guidance: "Identify the purpose of each processing activity when data is collected directly.",
    },
    {
      title: "Legal basis", reference: "Art. 13(1)(c)", url, all: ["basis"],
      guidance: "Check which legal basis the controller cites for each purpose and whether it fits.",
    },
    {
      title: "Recipients", reference: "Art. 13(1)(e)", url, all: ["recipients"], related: ["sharing"], conditional: true,
      guidance: "Where applicable, look for recipients or categories of recipients.",
    },
    {
      title: "International transfers", reference: "Art. 13(1)(f)", url,
      all: ["protectedTransfer"], related: ["transfer", "safeguard"], conditional: true,
      guidance: "If transfers are planned, check destinations, adequacy or relevant safeguards and how to obtain a copy.",
    },
    {
      title: "Retention or criteria", reference: "Art. 13(2)(a)", url, all: ["retention"],
      guidance: "Look for the storage period or, if that is impossible, how the period is determined.",
    },
    {
      title: "Individual rights", reference: "Art. 13(2)(b)", url, all: ["access", "correction", "deletion"],
      guidance: "Check access, rectification and erasure. Also review restriction, objection and portability.",
    },
    {
      title: "Consent withdrawal", reference: "Art. 13(2)(c)", url, all: ["withdrawal"], conditional: true,
      guidance: "For consent-based processing, check withdrawal at any time and the effect on earlier processing.",
    },
    {
      title: "Supervisory complaints", reference: "Art. 13(2)(d)", url, all: ["complaint"],
      guidance: "Check the right to lodge a complaint with a supervisory authority.",
    },
    {
      title: "Required data", reference: "Art. 13(2)(e)", url, all: ["obligation", "consequence"],
      guidance: "Review legal or contractual requirements, whether provision is obligatory and consequences of refusal.",
    },
    {
      title: "Data minimization", reference: "Art. 5(1)(c)", url, check: "minimization", all: [],
      guidance: "Compare the extent and precision of required data with its purpose. Necessity needs independent review.",
    },
  ],
};
