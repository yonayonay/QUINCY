import assert from "node:assert/strict";
import test from "node:test";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { stripVTControlCharacters } from "node:util";
import { assess, parseAssessmentOptions, regulations, type Jurisdiction } from "../src/compliance/assessment.ts";
import { extractEvidence, type EvidenceSource } from "../src/compliance/evidence.ts";
import { renderAssessments } from "../src/privacy-report.ts";
import { compareSignup } from "../src/signup-comparison.ts";
import { analyzeDocument } from "../src/policy.ts";

const codes: Jurisdiction[] = ["KR", "EU", "US-CA"];
test("every checklist and related provision is documented with the same official sources", () => {
  for (const code of codes) {
    const file = new URL("../docs/regulations/" + code.toLowerCase() + "/README.md", import.meta.url);
    const text = readFileSync(file, "utf8");
    const law = regulations[code];
    assert(text.includes(law.effective) && text.includes(law.reviewed));
    for (const rule of law.rules) {
      const line = text.split("\n").find(value => value.startsWith("| " + rule.title + " |"));
      assert(line?.includes(rule.reference) && text.includes(rule.url), rule.title);
      if (rule.relatedLaw) assert(line?.includes(rule.relatedLaw.reference.split(" · ")[0]) && text.includes(rule.relatedLaw.url));
    }
  }
});
const doc = (text: string, scope: EvidenceSource["scope"] = "policy", source = "Current page"): EvidenceSource =>
  ({ source, scope, evidence: extractEvidence(text) });
function status(code: Jurisdiction, title: string, ...documents: EvidenceSource[]) {
  const row = assess(code, documents).results.find(r => r.rule.title === title);
  assert(row, title);
  return row.status;
}

test("jurisdictions are explicit, repeatable, normalized and deduplicated", () => {
  assert.deepEqual(parseAssessmentOptions(["--color", "--demo"]), {
    selected: [], remaining: ["--color", "--demo"], explain: false,
  });
  assert.deepEqual(parseAssessmentOptions(["--jurisdiction=kr,EU", "--explain", "shop.test",
    "--jurisdiction", "US-CA,KR", "--no-color"]), {
    selected: codes, explain: true, remaining: ["shop.test", "--no-color"],
  });
  for (const args of [["--jurisdiction"], ["--jurisdiction=KR,"], ["--jurisdiction", "CA"],
    ["--jurisdiction", "--demo"], ["--jurisdiction", "__proto__"], ["--explain"]]) {
    assert.throws(() => parseAssessmentOptions(args), /--jurisdiction/);
  }
  const result = spawnSync(process.execPath, ["src/privacy.ts", "--jurisdiction", "synthetic-value", "--demo"], { encoding: "utf8" });
  assert.equal(result.status, 1);
  assert.equal(result.stdout, "");
  assert.match(result.stderr, /--jurisdiction/);
  assert(!result.stderr.includes("synthetic-value"));
});

test("no negative findings for missing, unavailable, unsupported or skipped policy text", () => {
  const failed: EvidenceSource = { scope: "policy", source: "site.test", evidence: undefined };
  for (const code of codes) {
    for (const documents of [[], [failed], [doc("Access denied")], [doc("개인정보처리방침")], [doc("Politique de confidentialité")]]) {
      assert(assess(code, documents).results.every(row => row.status === "UNKNOWN"));
    }
  }
  const readable = doc("We collect your email to provide access.");
  assert.equal(status("EU", "Retention or criteria", readable), "NOT FOUND");
  for (const incomplete of [failed, doc("We collect email.\n" + "x".repeat(1201)),
    doc("We collect email.\n" + " ".repeat(800000))]) {
    assert.equal(status("EU", "Retention or criteria", readable, incomplete), "UNKNOWN");
    assert.equal(status("KR", "Processing purpose", readable, incomplete), "FOUND");
  }
});

test("PIPA distinguishes the published policy from a collection consent notice", () => {
  const policy = doc([
    "개인정보의 처리 목적: 회원 가입 및 관리", "수집 항목: 이름, 이메일", "보유 기간: 회원 탈퇴 시까지",
    "동의를 거부할 권리가 있습니다.", "개인정보는 복구할 수 없도록 파기합니다.",
    "개인정보 보호책임자 연락처 synthetic-value@example.test",
    "광고주에게 이메일을 제공합니다.",
  ].join("\n"));
  for (const topic of ["Processing purpose", "Retention period", "Destruction method", "Privacy contact", "Third-party provision"]) {
    assert.equal(status("KR", topic, policy), "FOUND", topic);
  }
  const consent = doc("수집 항목: 이름, 이메일\n동의를 거부할 권리가 있습니다.", "consent");
  for (const topic of ["Refusal of consent", "Data in consent notice"]) {
    assert.equal(status("KR", topic, policy), "REVIEW");
    assert.equal(status("KR", topic, policy, consent), "FOUND");
  }
  assert.equal(status("KR", "Public privacy policy", consent), "UNKNOWN");
});

test("GDPR checks distinct concepts rather than matching headings or negated claims", () => {
  const policy = doc([
    "The data controller is Example. Contact us by email at synthetic-value@example.test.",
    "We collect your email to create your account. Our legal basis is consent.",
    "We keep your email for 12 months. We share email with payment processors.",
    "You can withdraw your consent. You can lodge a complaint with a supervisory authority.",
    "We transfer data outside the EEA. We use standard contractual clauses.",
    "You have the right to access, correct and delete your personal information.",
    "Provision is a contractual requirement. If you decline we cannot open an account.",
  ].join("\n"));
  for (const row of assess("EU", [policy]).results) {
    assert.equal(row.status, row.rule.check === "minimization" ? "UNKNOWN" : "FOUND", row.rule.title);
  }
  const weak = doc("We collect email. Legal basis. How long do we keep data? You cannot withdraw your consent. We do not keep data for 2 years.");
  assert.equal(status("EU", "Legal basis", weak), "NOT FOUND");
  assert.equal(status("EU", "Consent withdrawal", weak), "UNKNOWN");
  assert.equal(status("EU", "Retention or criteria", weak), "NOT FOUND");
  const other = doc("We transfer your data outside the EU.", "policy", "Overview");
  const detail = doc("We use standard contractual clauses.", "policy", "Detail");
  assert.equal(status("EU", "International transfers", other, detail), "REVIEW");
});

test("California notice, policy and opt-out conditions stay distinct", () => {
  const text = "We collect your email to provide our service. We retain information for one year. We do not sell or share your personal information.";
  const policy = doc(text);
  const notice = doc(text, "collection");
  for (const title of ["Data categories", "Retention or criteria", "Collection purposes", "Sale or sharing"]) {
    assert.equal(status("US-CA", title, policy), "REVIEW");
    assert.equal(status("US-CA", title, notice), "FOUND");
  }
  assert.equal(status("US-CA", "Notice at collection", policy), "UNKNOWN");
  assert.equal(status("US-CA", "Notice at collection", notice), "FOUND");
  assert.equal(status("US-CA", "Sale or sharing opt-out", policy), "N/A");
  const optOut = doc("Do Not Sell or Share My Personal Information\nLast updated March 2026.");
  assert.equal(status("US-CA", "Sale or sharing opt-out", optOut), "FOUND");
  assert.equal(status("US-CA", "Policy update date", optOut), "FOUND");
  const conflict = doc("We share your email with advertisers.");
  assert.equal(status("US-CA", "Sale or sharing opt-out", policy, conflict), "REVIEW");
  for (const line of ["We do not sell your personal data.", "We do not sell or share personal data unless you ask us to."]) {
    assert.equal(status("US-CA", "Sale or sharing opt-out", doc(line)), "UNKNOWN");
  }
});

test("field discrepancies prompt necessity review and never certify necessity", () => {
  const text = "At signup we collect your age.";
  const comparison = compareSignup({ required: ["birth date"], optional: [], unknown: [], unrecognized: 0 }, analyzeDocument(text));
  for (const code of codes) {
    const row = assess(code, [doc(text)], comparison).results.find(r => r.rule.check === "minimization");
    assert.equal(row?.status, "REVIEW");
    assert.match(row.reason, /birth date.*Age only/);
  }
});

test("every rule resolves to an official source and explanations contain only safe evidence", () => {
  const policy = doc("We collect your email to provide services. Contact us by email at synthetic-value@example.test. \x1b[31msecret");
  const all = codes.map(code => assess(code, [policy]));
  const plain = renderAssessments(all, true).join("\n");
  const color = renderAssessments(all, true, 8).join("\n");
  assert.equal(stripVTControlCharacters(color), plain);
  assert.match(color, /\x1b\[1;32m\[FOUND\]/);
  assert.match(plain, /Applicability · Unverified/);
  assert(!/synthetic-value|secret|example\.test|compliant|illegal/i.test(plain));
  for (const code of codes) {
    const report = renderAssessments([assess(code, [policy])], true, 1, 42).join("\n");
    const law = regulations[code];
    assert.equal(new Set(law.rules.map(rule => rule.title)).size, law.rules.length);
    for (const rule of law.rules) {
      assert(report.includes(rule.reference) && report.includes(rule.title) && report.includes(rule.url));
      assert(["www.law.go.kr", "eur-lex.europa.eu", "cppa.ca.gov"].includes(new URL(rule.url).hostname));
      assert(rule.guidance.length > 10);
    }
  }
});

const disclosureCases = [
  ["KR", "Retention period", "policy",
    "회원 개인정보의 보유 기간은 1년입니다.",
    "회원 개인정보를 1년간 보관합니다.",
    "이벤트 경품의 보관 기간은 1년입니다."],
  ["KR", "Refusal of consent", "consent",
    "수집 및 이용 동의를 거부할 수 있습니다.",
    "수집과 이용에 동의하지 않으셔도 됩니다.",
    "수집 및 이용 동의를 거부할 권리가 없습니다."],
  ["EU", "Legal basis", "policy",
    "Our legal basis for processing is consent.",
    "Consent is our legal basis for processing.",
    "Our legal basis for processing is not consent."],
  ["EU", "Consent withdrawal", "policy",
    "You may withdraw your consent at any time.",
    "Consent can be withdrawn by you at any time.",
    "You have no right to withdraw your consent."],
  ["US-CA", "Policy update date", "policy",
    "This privacy policy was last updated on May 1, 2026.",
    "We revised this privacy policy on May 1, 2026.",
    "Our mobile app was last updated on May 1, 2026."],
  ["US-CA", "Sale or sharing opt-out", "policy",
    "You can opt out of the sale of your personal information.",
    "You may tell us to stop selling your personal information at any time.",
    "You have no right to opt out of the sale of your personal information."],
] as const;

for (const [code, topic, scope, direct, paraphrase, unrelated] of disclosureCases) {
  test(code + " " + topic + " requires affirmative evidence about the relevant subject", () => {
    const intro = code === "KR" ? "회원가입 시 이메일을 수집합니다. " : "We collect your email at signup. ";
    const check = (line: string) => status(code, topic, doc(intro + line, scope));
    for (const line of [direct, paraphrase]) assert.equal(check(line), "FOUND", line);
    for (const line of [unrelated, ""]) assert.notEqual(check(line), "FOUND", line);
  });
}

test("transfer safeguards must apply to the described transfer", () => {
  const transfer = "We transfer personal data outside the EU. ";
  const check = (text: string) => status("EU", "International transfers", doc(transfer + text));
  assert.equal(check("We use standard contractual clauses."), "FOUND");
  for (const text of [
    "We are considering standard contractual clauses but have not adopted them.",
    "Our business partners use standard contractual clauses for their own employees.",
    "We do not use standard contractual clauses.",
    "We collect email. We use standard contractual clauses.",
  ]) assert.equal(check(text), "REVIEW");
});

test("a negative statement or introductory when does not erase affirmative disclosures", () => {
  const policy = doc("When you register we collect your email to create your account. We do not sell your email but we retain it for 30 days.");
  assert.equal(status("EU", "Processing purposes", policy), "FOUND");
  assert.equal(status("EU", "Retention or criteria", policy), "FOUND");
});

test("employee safeguards cannot support a claim about user data", () => {
  const transfer = "We transfer your personal data outside the EU";
  assert.equal(status("EU", "International transfers", doc(transfer + " under standard contractual clauses.")), "FOUND");
  assert.equal(status("EU", "International transfers",
    doc(transfer + ". We use standard contractual clauses for our employees.")), "REVIEW");
  assert.equal(status("EU", "International transfers",
    doc(transfer + ". We are planning to use standard contractual clauses.")), "REVIEW");
});

test("cross-border safeguards support alternate wording, clauses and processor tables", () => {
  for (const disclosure of [
    "When transferring data outside the EEA, we use standard contract clauses with local addendums.",
    "We transfer personal data from the European Union to other countries. For these transfers, we generally rely upon the standard contractual clauses.",
    "When transferring data from the European Union, our company relies upon legal mechanisms such as standard contractual clauses.",
    "Data processing location: United States\nGuarantees for international transfer: Standard Contractual Clauses, Binding Corporate Rules",
    "Destination\tSafeguards for international transfers\nCanada\tAdequacy decision",
    "개인정보의 국외 이전 시 표준계약조항을 적용합니다.",
  ]) assert.equal(status("EU", "International transfers", doc(disclosure)), "FOUND", disclosure);
  for (const text of [
    "We transfer user data outside the EU. Our partner uses standard contract clauses for new staff.",
    "We are considering international transfers using standard contractual clauses.",
    "We transfer data outside the EU. We do not rely on standard contract clauses.",
    "We transfer data internationally. Other services. We use standard contractual clauses.",
    "Guarantees for international transfers: No standard contractual clauses apply.",
    "We transfer data abroad. We explain what standard contractual clauses are.",
    "International transfers are protected by applicable law.",
  ]) assert.notEqual(status("EU", "International transfers", doc(text)), "FOUND", text);
});

test("contacting a public data protection authority is distinct from a company privacy contact", () => {
  for (const text of [
    "Depending on your jurisdiction, you may also contact your local Data Protection Authority directly.",
    "You have the right to contact your local data protection supervisory authority.",
    "개인정보 침해에 대한 신고나 상담이 필요한 경우 아래 기관에 문의 가능합니다.\n개인정보침해신고센터",
  ]) assert.equal(status("EU", "Supervisory complaints", doc(text)), "FOUND", text);
  for (const text of [
    "You can contact our Data Protection Officer.", "We cooperate with local data protection authorities.",
    "You cannot contact the data protection authority.", "You may file a complaint with our support team.",
  ]) assert.notEqual(status("EU", "Supervisory complaints", doc(text)), "FOUND");
});

test("a negative adequacy assessment need not negate an affirmative transfer or contractual safeguard", () => {
  const route = "We transfer personal data from the European Union, Switzerland and Norway to countries that have not been recognized as adequate.";
  const protection = "When we engage in such transfers, we generally rely on standard contractual clauses.";
  assert.equal(status("EU", "International transfers", doc(route + " " + protection)), "FOUND");
  assert.notEqual(status("EU", "International transfers", doc("We do not transfer personal data outside the EU. " + protection)), "FOUND");
  assert.notEqual(status("EU", "International transfers", doc(route + " We have not adopted standard contractual clauses.")), "FOUND");
  assert.notEqual(status("EU", "International transfers", doc("We send data overseas. Unrelated information. " + protection)), "FOUND");
});

test("explicit policy wording supports contact channels, retention, consent, and update dates", () => {
  const cases = [
    ["EU", "Consent withdrawal", "Processing relies on your consent, which can be withdrawn at any time."],
    ["EU", "Consent withdrawal", "You may withdraw that consent at any time."],
    ["EU", "Consent withdrawal", "회원은 언제든지 개인정보 동의를 철회하거나 서비스를 해지할 수 있습니다."],
    ["EU", "Legal basis", "회사는 이용자의 동의를 기반으로 개인정보를 수집 및 처리합니다."],
    ["EU", "Legal basis", "회원 가입 과정에서 개인정보 보호법 제15조 제1항 제4호에 따라 계약 이행을 위해 개인정보를 수집합니다."],
    ["EU", "Retention or criteria", "Your login records are kept for as long as the feature is enabled."],
    ["EU", "Retention or criteria", "We limit use of personal information by keeping it for as long as necessary."],
    ["EU", "Individual rights", "Through your account interface, you can directly access, edit, delete, or export personal data."],
    ["EU", "Processing purposes", "Phone numbers are used to provide our service."],
    ["EU", "Recipients", "Your communication may be accessible to the software providers we use for support."],
    ["US-CA", "Policy update date", "공고일자 : 2025년 12월 10일"],
    ["US-CA", "Policy update date", "개인정보처리방침 변경공고일: 2026. 3. 1."],
    ["US-CA", "Policy update date", "Updated May 2, 2025"],
    ["US-CA", "Request methods", "You can request a copy of your data in your account settings."],
  ] as const;
  for (const [code, topic, text] of cases) assert.equal(status(code, topic, doc(text)), "FOUND", text);
  for (const text of ["Our app was updated May 2, 2025", "이벤트 공고일자 : 2026년 3월 22일", "Effective June 1, 2025"]) {
    assert.notEqual(status("US-CA", "Policy update date", doc(text)), "FOUND", text);
  }
  assert.notEqual(status("EU", "Individual rights", doc("We access, edit and delete personal data.")), "FOUND");
  assert.notEqual(status("EU", "Consent withdrawal", doc("Your consent cannot be withdrawn.")), "FOUND");
});

test("a conditional introduction is distinct from a question or denial of a privacy right", () => {
  const contact = "you have the right to contact a local supervisory authority.";
  assert.equal(status("EU", "Supervisory complaints", doc("If our team cannot resolve the issue, " + contact)), "FOUND");
  const withdrawal = "Where processing depends on consent, you may withdraw that consent by contacting us.";
  assert.equal(status("EU", "Consent withdrawal", doc(withdrawal)), "FOUND");
  for (const line of [
    "Where can you withdraw your consent?",
    "Where you may withdraw your consent",
    "If we cannot help, you may not withdraw your consent.",
  ]) assert.notEqual(status("EU", "Consent withdrawal", doc(line)), "FOUND");
  assert.notEqual(status("EU", "Supervisory complaints",
    doc("If we cannot help, you cannot contact a local supervisory authority.")), "FOUND");
});

test("account controls can list an extra action and give a route after the rights", () => {
  const actions = "You can access, amend, download, and delete your personal data";
  const route = " by logging in and visiting your account settings.";
  assert.equal(status("EU", "Individual rights", doc(actions + route)), "FOUND");
  assert.equal(status("US-CA", "Request methods", doc(actions + route)), "FOUND");
  assert.notEqual(status("US-CA", "Request methods", doc(actions + ". Check your notification settings.")), "FOUND");
  for (const line of [actions.replace("amend, ", ""), actions.replace("You can", "We"), actions.replace("can", "cannot")]) {
    assert.notEqual(status("EU", "Individual rights", doc(line + route)), "FOUND");
  }
});

test("preventing recovery is not a denial of data destruction", () => {
  const check = (text: string) => status("KR", "Destruction method", doc(text));
  assert.equal(check("전자 파일은 복구 및 재생되지 않도록 안전하게 삭제합니다."), "FOUND");
  assert.notEqual(check("전자 파일은 복구 및 재생되지 않도록 삭제하지 않습니다."), "FOUND");
  assert.notEqual(check("삭제된 파일이 복구되지 않습니다."), "FOUND");
});

test("certified frameworks and implemented transfer clauses survive abbreviations and clause order", () => {
  const check = (text: string) => status("EU", "International transfers", doc(text));
  for (const text of [
    "Our safeguards include implementing the European Commission's Standard Contractual Clauses for transfers originating in the EEA.",
    "We comply with the EU-U.S. Data Privacy Framework for transfers of personal data.",
    "Example has certified its adherence to the EU–U.S. Data Privacy Framework Principles.",
    "We use Standard Contractual Clauses to transfer your personal data from Europe to the United States.",
    "International Data Transfers\nWe have entered into standard contractual clauses with our providers.",
    "We protect transfers to countries outside the European Economic Area by relying on SCCs.",
    "For cross-border transfers of your personal data we rely on the recipient country's adequacy decision.",
  ]) assert.equal(check(text), "FOUND", text);
  for (const text of [
    "We do not participate in the EU-U.S. Data Privacy Framework.",
    "We are considering certifying to the EU-U.S. Data Privacy Framework.",
    "A vendor is certified under the EU-U.S. Data Privacy Framework.",
    "Our supplier participates in the EU-U.S. Data Privacy Framework for its employees.",
    "See a description of the EU-U.S. Data Privacy Framework.",
    "Standard contractual clauses for other companies are discussed here.",
    "We use cookies for advertising. International transfers. Our business partners rely on SCCs.",
    "We comply with the U.S. laws on transfers. We may consider SCCs in the future.",
  ]) assert.notEqual(check(text), "FOUND", text);
});

test("linked rights and request instructions keep the data subject in scope", () => {
  const rights = (text: string) => status("EU", "Individual rights", doc(text));
  for (const text of [
    "You may access, correct or delete your account information.",
    "Your rights include access to, rectification and erasure of your personal data.",
    "You can request access to your personal data. You have the right to rectify inaccurate data and request erasure of your data.",
    "You have the following rights:\nAccess your personal information\nUpdate inaccurate personal information\nDelete your personal information",
    "회원은 설정에서 본인의 개인정보를 조회, 수정 및 삭제할 수 있습니다.",
  ]) assert.equal(rights(text), "FOUND", text);
  for (const text of [
    "We may access, edit and delete customer data.",
    "You cannot access, rectify or erase your information.",
    "You can access and delete personal data. We correct invoices.",
    "Your rights\nAccess our products\nEdit documents\nDelete your files",
    "Your rights\nOther purposes\nAccess, edit and delete your personal data",
  ]) assert.notEqual(rights(text), "FOUND", text);
  for (const text of ["To make requests regarding your personal data, use our request portal.",
    "You can exercise your data protection rights by emailing us.",
    "To request access or deletion of your account, contact us.",
    "Please email us to exercise your privacy rights."]) {
    assert.equal(status("US-CA", "Request methods", doc(text)), "FOUND", text);
  }
  assert.notEqual(status("US-CA", "Request methods", doc("Contact us for help logging in.")), "FOUND");
});

test("purposes, processing grounds and retention criteria include policy tables and equivalent wording", () => {
  const cases = [
    ["Processing purposes", "We use your information to administer your account."],
    ["Processing purposes", "Payment data is processed for the purpose of providing our services."],
    ["Processing purposes", "We process personal information for the following purposes:\nTo improve the service and prevent fraud."],
    ["Legal basis", "We have a legitimate interest in processing account data to prevent fraud."],
    ["Legal basis", "Processing of your personal information is necessary for the performance of our contract."],
    ["Legal basis", "Our lawful bases for processing include the following:\nPerformance of a contract"],
    ["Legal basis", "개인정보 보호법 제15조 제1항 제1호에 따라 정보주체의 동의를 받아 처리합니다."],
    ["Retention or criteria", "We store account data for as long as you are a customer."],
    ["Retention or criteria", "We retain your personal information for the period necessary to fulfill the purposes described above."],
    ["Retention or criteria", "We delete your account information within 90 days after closure."],
    ["Retention or criteria", "회원정보\t필수 이메일\t회원탈퇴 후 5일"],
    ["Consent withdrawal", "You may withdraw your previously granted consent at any time."],
    ["Supervisory complaints", "You may lodge a complaint with a data protection authority in your country."],
  ] as const;
  for (const [topic, text] of cases) assert.equal(status("EU", topic, doc(text)), "FOUND", text);
  for (const [topic, text] of [
    ["Legal basis", "We advertise information about legitimate interests and contract law."],
    ["Legal basis", "Our privacy office is not relying on consent."],
    ["Retention or criteria", "We delete your coupons within 30 days."],
    ["Consent withdrawal", "You may unsubscribe from emails."],
    ["Supervisory complaints", "You may complain to our privacy department."],
  ]) assert.notEqual(status("EU", topic, doc(text)), "FOUND", text);
});

test("disposal must be tied to removal, with uncertainty preserved for unsupported wording", () => {
  for (const line of [
    "When we no longer need your personal information, we delete or anonymize it.",
    "Once the retention period ends, we de-identify your personal data.",
    "We delete account data permanently.",
    "On deletion, your account information cannot be recovered.",
    "We will delete or anonymise personal data after account closure.",
  ]) assert.equal(status("KR", "Destruction method", doc(line)), "FOUND", line);
  for (const line of [
    "We use anonymized data for analytics.",
    "Our staff may delete or anonymize draft articles.",
    "We do not permanently erase your information.",
    "We will delete your data within 60 days.",
    "Anonymized statistics are shared with service providers.",
  ]) assert.notEqual(status("KR", "Destruction method", doc(line)), "FOUND", line);
  for (const [topic, text] of [
    ["Retention or criteria", "Our data retention schedule is available in a separate document."],
    ["Legal basis", "See the additional information about our lawful grounds for processing below."],
    ["Individual rights", "Your data subject rights are explained in the regional addendum."],
  ]) assert.equal(status("EU", topic, doc("We collect email. " + text)), "UNKNOWN", text);
  assert.equal(status("EU", "Retention or criteria", doc("We collect email. We use cookies.")), "NOT FOUND");
});

test("processing tables, qualifications and rights in separate clauses remain attributable", () => {
  const items = [
    ["Legal basis", "We rely on our legitimate interests where they are not outweighed by your rights."],
    ["Legal basis", "Purpose\tLegal basis\nDeliver our services\tPerformance of a contract"],
    ["Legal basis", "To provide account management we process personal data based on legitimate interests."],
    ["Individual rights", "Access\tRequest access to your personal data.\nRectification\tRequest that we update your personal data.\nErasure\tRequest that we erase your personal data."],
    ["Individual rights", "You have the right to obtain a copy of your data, as well as to seek to update, delete or correct this information."],
    ["Consent withdrawal", "If you have previously provided consent, you are free to withdraw it at any time."],
    ["Retention or criteria", "Account information is retained for the duration of your subscription."],
    ["Processing purposes", "We use the personal information we collect for purposes including the following:\nTo improve our products."],
  ] as const;
  for (const [topic, s] of items) assert.equal(status("EU", topic, doc(s)), "FOUND", s);
  for (const s of [
    "We do not rely on legitimate interests where they are not outweighed by your rights.",
    "We may consider relying on legitimate interests in the future.",
    "The office explains the concept of legitimate interests.",
  ]) assert.notEqual(status("EU", "Legal basis", doc(s)), "FOUND");
  assert.notEqual(status("EU", "Individual rights", doc("We have access to personal data. You may update or delete your account.")), "FOUND");
  assert.notEqual(status("EU", "Consent withdrawal", doc("You consent to emails. You may withdraw the payment.")), "FOUND");
});

test("a policy date and contact alone cannot establish coverage of other topics", () => {
  const header = doc("Last updated April 10, 2026.\nYou can contact our privacy officer by email.");
  assert.equal(status("US-CA", "Policy update date", header), "FOUND");
  assert.equal(status("EU", "Retention or criteria", header), "UNKNOWN");
  assert.equal(status("EU", "Processing purposes", header), "UNKNOWN");
});

test("ongoing need is a retention criterion and a fallback does not negate a disposal procedure", () => {
  assert.equal(status("EU", "Retention or criteria", doc("We retain your personal data where we have an ongoing legitimate business need to do so.")), "FOUND");
  assert.equal(status("EU", "Retention or criteria", doc("We collect email. We store your details. We have an ongoing business need for funding.")), "NOT FOUND");
  assert.equal(status("KR", "Destruction method", doc("When we have no ongoing business need to process your personal information, we will either delete or anonymise it or, if this is not possible, restrict access to the backups.")), "FOUND");
  assert.notEqual(status("KR", "Destruction method", doc("We do not delete or anonymise your data or, if this is not possible, restrict backups.")), "FOUND");
  assert.equal(status("EU", "Processing purposes", doc("Standard contractual clauses.")), "UNKNOWN");
});
