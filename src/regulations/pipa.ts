import type { Regulation } from "./types.ts";

const article = (id: number) => "https://www.law.go.kr/lsLinkCommonInfo.do?lsJoLnkSeq=" + id;
const policy = article(1006185717);
const consent = "https://www.law.go.kr/LSW/lsLinkCommonInfo.do?lsJoLnkSeq=1029334809";

export const pipa: Regulation = {
  region: "South Korea", name: "PIPA", effective: "2026-09-11", reviewed: "2026-12-15",
  rules: [
    {
      title: "Public privacy policy", reference: "Art. 30(2)", url: policy,
      all: ["policy"], check: "presence",
      guidance: "Check whether people can easily locate and read the published policy.",
    },
    {
      title: "Processing purpose", reference: "Art. 30(1)1", url: policy, all: ["purpose"],
      relatedLaw: { reference: "Art. 15(2)1 · Collection by consent", url: consent },
      guidance: "Look for a specific explanation of why the operator processes personal data.",
    },
    {
      title: "Retention period", reference: "Art. 30(1)2", url: policy, all: ["retention"],
      relatedLaw: { reference: "Art. 15(2)3 · Collection by consent", url: consent },
      guidance: "Check processing and retention periods for each purpose, including exceptions.",
    },
    {
      title: "Data in consent notice", reference: "Art. 15(2)2", url: consent,
      scope: "consent", conditional: true, all: ["categories"], related: ["examples"],
      guidance: "For consent-based collection, check the items disclosed when requesting consent.",
    },
    {
      title: "Refusal of consent", reference: "Art. 15(2)4", url: consent,
      scope: "consent", conditional: true, all: ["refusal"], related: ["consequence"],
      guidance: "When seeking consent, explain the right to refuse and any disadvantages of refusal.",
    },
    {
      title: "Data minimization", reference: "Art. 16(1)", url: "https://www.law.go.kr/LSW/lsLinkCommonInfo.do?lsJoLnkSeq=1006184211",
      check: "minimization", all: [],
      guidance: "Review necessity for the stated purpose. The operator bears the burden of proving minimization.",
    },
    {
      title: "Third-party provision", reference: "Art. 30(1)3", url: policy,
      relatedLaw: { reference: "Art. 17(2) · Third-party provision by consent", url: article(1029331563) },
      conditional: true, all: ["sharing", "recipients"], related: ["recipients"],
      guidance: "Where applicable, review third-party provision separately from outsourced processing.",
    },
    {
      title: "Destruction method", reference: "Art. 30(1)3-2", url: policy, all: ["disposal"],
      relatedLaw: { reference: "Art. 21 · Destruction duty", url: article(1029331499) },
      guidance: "Check the destruction procedure, method and details of any legally required preservation.",
    },
    {
      title: "Exercise of rights", reference: "Art. 30(1)5", url: policy,
      all: ["access", "exercise"], related: ["deletion", "correction"],
      guidance: "Review rights, duties and request procedures for individuals and their legal representatives.",
    },
    {
      title: "Privacy contact", reference: "Art. 30(1)6", url: policy, all: ["contact", "officer"],
      guidance: "Check the officer or department identity and a way to contact it about privacy concerns.",
    },
  ],
};
