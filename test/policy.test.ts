import assert from "node:assert/strict";
import test from "node:test";
import { analyzeDocument, analyzePolicy } from "../src/policy.ts";
import { describeTraffic, renderVisit, type Visit } from "../src/privacy-report.ts";

test("signup fields stay distinct from later collection and visible controls", () => {
  const findings = analyzePolicy([
    "Sign up with email",
    "When you create an account, we collect your name, email address and password.",
    "We may collect device identifiers when you use the app.",
    "For paid subscriptions, we collect your payment information.",
  ].join("\n"));
  assert.equal(findings.length, 3);
  assert.deepEqual(findings.find(f => f.action === "At signup")?.data, ["name", "email", "password"]);
  assert.deepEqual(findings[0], {
    action: "Other collection", data: ["payment details"], recipients: [],
    priority: "HIGH", conditions: ["paid service"],
  });
  assert.deepEqual(findings.find(f => f.data.includes("device ID"))?.conditions, ["possible"]);
});

test("preserves user control and pairs fields only with their stated recipients", () => {
  const findings = analyzePolicy([
    "With your consent, we may share your precise location with advertising partners.",
    "We share your phone number when you direct us to share it with an advertiser.",
    "We share device IDs with analytics providers and email addresses with payment processors.",
  ].join("\n"));
  assert.deepEqual(findings.find(f => f.data.includes("precise location")), {
    action: "Sharing", data: ["precise location"], recipients: ["advertisers"],
    priority: "HIGH", conditions: ["possible", "with consent"],
  });
  assert.deepEqual(findings.find(f => f.data.includes("phone"))?.conditions, ["at your request"]);
  assert.deepEqual(findings.find(f => f.data.includes("device ID"))?.recipients, ["analytics providers"]);
  assert.deepEqual(findings.find(f => f.data.includes("email"))?.recipients, ["payment processors"]);
});

test("distinguishes a sale, a passive disclosure and a generic sharing statement", () => {
  const findings = analyzePolicy("We may sell your browsing history to data brokers. Your IP address is disclosed to service providers. We share personal information with partners.");
  assert.deepEqual(findings[0], {
    action: "Sale", data: ["browsing history"], recipients: ["data brokers"],
    conditions: ["possible"], priority: "HIGH",
  });
  assert.deepEqual(findings.find(f => f.data.includes("IP address"))?.recipients, ["service providers"]);
  assert.deepEqual(findings.find(f => f.recipients.includes("partners"))?.data, []);
});

test("rejects denials, user actions, questions, inbound transfers and aggregate reports", () => {
  for (const sentence of [
    "Sign up with email", "We never sell your location data.", "We don't sell any information to advertisers.",
    "We do not share your email with advertising partners.", "How do we share contact information with partners?",
    "You may share your photos with advertisers.", "Advertisers share your email address with us.",
    "We share anonymized location data with researchers.", "We provide advertisers with aggregated age reports.",
    "We use information we collect to email you.", "당사는 개인정보를 제3자에게 제공하지 않습니다.",
  ]) assert.deepEqual(analyzePolicy(sentence), [], sentence);
});

test("does not infer recipients across actions or equate signup data with all data shared", () => {
  const findings = analyzePolicy("At registration we collect your email and share your device ID with analytics providers. We do not sell your data, but we may share your IP address with service providers.");
  assert.deepEqual(findings.map(f => [f.action, f.data, f.recipients]), [
    ["At signup", ["email"], []],
    ["Sharing", ["device ID"], ["analytics providers"]],
    ["Sharing", ["IP address"], ["service providers"]],
  ]);
});

test("explicit lists do not imply that every recipient receives every field", () => {
  const findings = analyzePolicy([
    "When you sign up, we collect the following:", "Email address", "Phone number",
    "Who we share information with:", "Advertisers", "Service providers",
    "How to contact us?", "Data brokers",
  ].join("\n"));
  assert.deepEqual(findings.map(f => [f.action, f.data, f.recipients]), [
    ["At signup", ["email", "phone"], []],
    ["Listed recipients", [], ["advertisers", "service providers"]],
  ]);
});

test("Korean signup and sharing statements preserve conditions and categories", () => {
  const findings = analyzePolicy("회원가입 시 이름과 이메일, 휴대전화번호를 수집합니다. 이용자의 동의가 있는 경우 전화번호를 광고주에게 제공할 수 있습니다.");
  assert.deepEqual(findings[0], {
    action: "Sharing", data: ["phone"], recipients: ["advertisers"],
    conditions: ["possible", "with consent"], priority: "HIGH",
  });
  assert.deepEqual(findings[1].data, ["name", "email", "phone"]);
  assert.equal(findings[1].action, "At signup");
});

test("matches policy table rows independently and withholds unrecognized company names", () => {
  const findings = analyzePolicy([
    "수집 목적\t수집 항목", "회원가입\t이름, 이메일", "배송\t전화번호",
    "제공받는 자\t제공하는 개인정보의 항목\t이용 목적",
    "광고주\t기기 식별자\t광고", "UnknownCompany\t이메일\t고객 응대",
    "다른 내용", "분석업체\t정밀 위치\t분석",
  ].join("\n"));
  assert.equal(findings.length, 3);
  assert.deepEqual(findings.find(f => f.action === "At signup")?.data, ["name", "email"]);
  assert.deepEqual(findings.find(f => f.recipients.includes("advertisers"))?.data, ["device ID"]);
  assert.deepEqual(findings[0].recipients, ["unclassified recipient"]);
  assert.doesNotMatch(JSON.stringify(findings), /UnknownCompany|phone|location/);
});

test("keeps registration examples separate from paid-plan conditions", () => {
  const findings = analyzePolicy("We collect information when you open an account such as an email address or username. For paid plans we collect billing address and payment details.");
  assert.deepEqual(findings.find(f => f.action === "At signup")?.conditions, ["examples"]);
  assert.deepEqual(findings.find(f => f.action === "Other collection")?.conditions, ["paid service"]);
});

test("recognizes signup examples in a disclosure without assigning requirements or adjacent fields", () => {
  const { findings, rules } = analyzeDocument([
    "What information do we collect?", "Highlights", "Some examples of the information we collect:",
    "•The details you give us when you sign up for the service, like your email, phone number or age",
    "•We collect photos after you sign up.",
    "Information and content you provide, such as your name or email address",
  ].join("\n"));
  assert.deepEqual(findings.filter(f => f.action === "At signup"), [{
    action: "At signup", data: ["email", "phone", "age"], conditions: ["examples"], recipients: [], priority: "REVIEW",
  }]);
  assert.deepEqual(rules, { required: [], optional: [], excluded: [] });
  assert.deepEqual(findings.filter(f => f.action === "Other collection").map(f => f.data), [["name", "email"], ["photos"]]);
});

test("a reference to giving information needs a positive signup context", () => {
  for (const sentence of [
    "You give us your email after signing up.",
    "You can give us your phone number when you contact support.",
    "You do not give us your age when you register.",
    "Information you provide to advertisers, such as your name.",
    "When you sign up, we share your email with advertisers.",
    "회원가입 후 사진을 수집합니다.",
  ]) assert(!analyzePolicy(sentence).some(f => f.action === "At signup"), sentence);
});

const visit: Visit = {
  destination: "shop.test", responses: [describeTraffic(new URL("https://shop.test"), null, {}, true)],
  inputs: [], persistentCookies: 0, sessionCookies: 0, incomplete: 0, storageKeys: 0, unreadBodies: 0,
  externalCookieSites: [],
};

test("policy priorities reach the summary without inventing a traffic finding or leaking raw text", () => {
  const text = "We may share your email address secret@example.test with advertisers. \x1b[1msecret";
  const findings = analyzePolicy(text + ". " + text);
  assert.equal(findings.length, 1);
  const report = renderVisit({ ...visit, policies: [{ source: "Privacy policy", findings }] }, 8);
  assert.match(report, /shop.test  \x1b\[1;31m\[HIGH\]/);
  assert.match(report, /No matching signals in this visit/);
  assert.match(report, /Policy disclosures\n  Privacy policy\n    \x1b\[1;31m\[HIGH\]/);
  assert.match(report, /email → advertisers \(possible\)/);
  assert.match(report, /Signup collection: Unknown/);
  assert.doesNotMatch(report, /secret|example.test|\[OK\]/);
  assert.doesNotMatch(JSON.stringify(findings), /secret|example.test/);
});

test("reports missing evidence and unreadable documents explicitly", () => {
  const report = renderVisit({ ...visit, policies: [
    { source: "Current page", findings: [] }, { source: "Terms of service", findings: null },
  ] });
  assert.match(report, /\[REVIEW\] Terms of service · Unavailable/);
  assert.match(report, /Signup collection: Unknown/);
  assert.match(report, /Third-party sharing: Unknown/);
  assert.doesNotMatch(report, /safe|\[OK\]/i);
});

test("negation stays with its action and does not erase a positive disclosure", () => {
  for (const [text, action, data] of [
    ["We share your email with advertisers and do not sell it.", "Sharing", "email"],
    ["We share email addresses with advertisers, not phone numbers.", "Sharing", "email"],
    ["We collect email at signup and do not sell it.", "At signup", "email"],
    ["We sell your personal data to data brokers and do not share it with partners.", "Sale", undefined],
    ["당사는 제3자에게 이메일을 제공하지 않으며 광고주에게 전화번호를 제공합니다.", "Sharing", "phone"],
    ["광고주에게 이메일을 제공하며 제3자에게 전화번호를 제공하지 않습니다.", "Sharing", "email"],
    ["회원가입 시 이메일을 수집하고 제3자에게 제공하지 않습니다.", "At signup", "email"],
  ]) {
    const result = analyzePolicy(text!);
    assert.deepEqual(result.map(f => [f.action, f.data]), [[action, data ? [data] : []]]);
  }
  assert.deepEqual(analyzePolicy("We do not sell or share your email with partners."), []);
  assert.deepEqual(analyzePolicy("We do not sell data, not even email addresses."), []);
});

test("an optional purpose is separate from an optional field in disclosures and signup rules", () => {
  const { rules, findings } = analyzeDocument("At signup we collect your email for optional marketing.");
  assert.deepEqual(rules.optional, []);
  assert.deepEqual(findings[0].conditions, ["optional purpose"]);
  const disclosure = renderVisit({ ...visit, policies: [{ source: "Current page", findings }] });
  assert.match(disclosure, /\[REVIEW\] At signup · email \(optional purpose\)/);
  assert.doesNotMatch(disclosure, /optional items/);
});

test("device and network terms cannot stand in for phone numbers or postal addresses", () => {
  for (const [line, expected] of [
    ["When you register we collect your mobile device information.", ["device information"]],
    ["회원가입 시 IP 주소를 수집합니다.", ["IP address"]],
    ["회원가입 시 IP주소와 전자우편 주소를 수집합니다.", ["email", "IP address"]],
    ["회원가입 시 이메일 주소와 배송지 주소를 수집합니다.", ["email", "postal address"]],
    ["At signup we collect your mobile phone number and your home address.", ["phone", "postal address"]],
  ] as const) assert.deepEqual(analyzePolicy(line)[0].data, expected);
  assert(!analyzePolicy("At signup we collect your mobile browser type.").some(f => f.data.includes("phone")));
});

test("distinguishes subscription and post-registration collection from account creation", () => {
  for (const line of [
    "We collect your email when you sign up for our newsletter.",
    "We collect email when you register for a webinar.",
    "We collect your phone after they sign up.",
    "We collect your name after you register.",
    "뉴스레터 가입 시 이메일을 수집합니다.",
  ]) assert(!analyzePolicy(line).some(f => f.action === "At signup"), line);
  assert.equal(analyzePolicy("We collect email when you register for an account.")[0].action, "At signup");
});

test("signup list boundaries stop at a new purpose or heading", () => {
  for (const heading of ["For deliveries", "Sharing", "Other purposes"]) {
    const result = analyzePolicy(["Information we collect at signup:", "Email address", "Phone number", heading, "Shipping address"].join("\n"));
    assert.deepEqual(result.map(f => [f.action, f.data]), [["At signup", ["email", "phone"]]]);
  }
});

test("the report marks a truncated or partially skipped policy even without recognized findings", () => {
  const claim = "We sell your email to advertisers.";
  for (const [text, detail] of [
    [" ".repeat(800000) + claim, /Text truncated/],
    ["We sell your email to advertisers " + "x".repeat(1200), /1 long clause/],
  ] as const) {
    const analysis = analyzeDocument(text);
    const report = renderVisit({ ...visit, policies: [{ source: "Privacy policy", ...analysis }] });
    assert.match(report, /shop.test  \[REVIEW\]/);
    assert.match(report, detail);
  }
  const full = analyzeDocument("x".repeat(1200) + "\n" + claim);
  assert.equal(full.findings[0].action, "Sale");
  assert.doesNotMatch(renderVisit({ ...visit, policies: [{ source: "Privacy policy", ...full }] }), /Text truncated|long clause/);
});

test("reports coverage limits only when a clause or document exceeds the threshold", () => {
  const claim = "We sell your email to advertisers";
  for (const offset of [-1, 0, 1]) {
    const clause = analyzeDocument(claim + " " + "x".repeat(1200 - claim.length - 1 + offset));
    assert.equal(clause.coverage.skippedClauses, Number(offset > 0));
    assert.equal(clause.findings.length, Number(offset <= 0));
    const document = analyzeDocument(claim.padStart(800000 + offset));
    assert.equal(document.coverage.truncated, offset > 0);
    if (offset <= 0) assert.equal(document.findings[0].action, "Sale");
  }
});

function signupData(text: string) {
  return [...new Set(analyzePolicy(text).filter(f => f.action === "At signup").flatMap(f => f.data))].sort();
}

test("branded account creation covers credentials, optional names and birthdays in local context", () => {
  const policy = [
    "Account information. When you create a Luna Cloud account, you can choose a username and password, and provide a contact method (such as an email address and/or phone number). You may also have the option to add your name or choose a display name.",
    "When you create a Luna Cloud account, you also need to provide your birthday.",
    "After you create a Luna Cloud account, we collect your gender. You may add a photo when posting.",
  ].join("\n");
  assert.deepEqual(signupData(policy), ["birth date", "email", "name", "password", "phone", "username"]);
  assert.deepEqual(signupData("You register a phone number when you create a Violet account."), ["phone"]);
  for (const line of [
    "We collect your name after you open a Luna account.",
    "When you create a business profile, we collect your gender.",
    "Register for a newsletter by providing your email.",
    "When you create an Oak account, we never collect your phone.",
  ]) assert.deepEqual(signupData(line), []);
});

test("account recovery and verification disclosures are scoped to the registration paragraph", () => {
  const account = "Creating an Oak account gives access to our apps. You can provide an external email address for password recovery.";
  const verification = "We prevent automated creation of accounts by spam bots. You may be asked to verify using email or SMS. Phone numbers and email addresses are saved temporarily to deliver verification codes.";
  assert.deepEqual(signupData(account + "\n" + verification), ["email", "phone"]);
  assert.deepEqual(signupData("Creating an Oak account gives access to our apps.\nYou can provide an email address for password recovery."), []);
  assert.deepEqual(signupData("We use SMS for account recovery after you register."), []);
});

test("Korean registration headings bind only their field list, preserving separate requirements", () => {
  const text = "회원 가입 시\n아이디, 비밀번호, 이름, 생년월일, 성별, 휴대전화번호, 이메일 주소(본인확인 이메일 주소 등록 시)\n서비스 이용 시\n위치정보";
  assert.deepEqual(signupData(text), ["birth date", "email", "gender", "name", "password", "phone", "username"]);
  const program = "[교육센터 회원 가입 시]\n[필수] 이름, 아이디, 비밀번호\n[선택] 이메일 주소, 전화번호\n배송 시\n배송지 주소";
  assert.deepEqual(signupData(program), ["email", "name", "password", "phone", "username"]);
  const { rules } = analyzeDocument(program);
  assert.deepEqual(rules.required.sort(), ["name", "password", "username"]);
  assert.deepEqual(rules.optional.sort(), ["email", "phone"]);
  for (const heading of ["회원 가입 후", "뉴스레터 회원가입 시", "회원 가입 시 수집하지 않는 항목", "이벤트 가입 시"]) {
    assert.deepEqual(signupData(heading + "\n생년월일, 이메일"), []);
  }
});

test("signup tables and standalone rows distinguish collection from other purposes", () => {
  assert.deepEqual(signupData("수집 시점\t수집하는 개인정보 항목\t보유기간\n회원 가입 시\t성별, 생년월일\t탈퇴 시\n결제 시\t카드번호\t5년"), ["birth date", "gender"]);
  assert.deepEqual(signupData("회원 가입 시\t아이디, 비밀번호, 이름\n배송 시\t주소"), ["name", "password", "username"]);
  assert.deepEqual(signupData("회원가입 시\n수집하지 않는 정보: 이메일\n전화번호"), []);
});

test("standalone requirement labels bind only the adjacent registration list", () => {
  const text = "[개인회원 가입 시]\n[필수]\n아이디, 비밀번호, 이름\n[선택]\n이메일, 전화번호\n[결제 시]\n[필수]\n카드번호";
  const { rules } = analyzeDocument(text);
  assert.deepEqual(signupData(text), ["email", "name", "password", "phone", "username"]);
  assert.deepEqual(rules.required.sort(), ["name", "password", "username"]);
  assert.deepEqual(rules.optional.sort(), ["email", "phone"]);
  for (const next of ["[결제 시] 카드번호", "[선택] 성별", "가입 후 휴대전화번호를 등록합니다.", "수집하지 않는 정보: 이름"]) {
    assert.deepEqual(signupData("회원 가입 시\n[필수]\n" + next), []);
  }
});

test("eligibility and meeting registration are not account data collection", () => {
  for (const text of [
    "Users must be at least 16 years of age to create an account.",
    "To sign up, you must be over the age of 18.",
    "Registration information: when registering for a video meeting we collect your name and email.",
    "When you register for our online workshop, you provide a phone number.",
    "When you join our newsletter we collect an email address.",
    "You must be at least 13 years old to register for our community.",
  ]) assert.deepEqual(signupData(text), [], text);
  assert.deepEqual(signupData("To create an account, you must provide your age."), ["age"]);
  assert.deepEqual(signupData("You must be 18 years of age to register and provide your email."), ["email"]);
});

test("joining a service, credentials and scoped account lists preserve timing", () => {
  assert.deepEqual(signupData("When you join our Services, we collect information like your name, email, birthday and gender."), ["birth date","email","gender","name"]);
  assert.deepEqual(signupData("To create or update a workspace account, you supply an email address, phone number and password."), ["email","password","phone"]);
  assert.deepEqual(signupData("After you join our service, we collect your age."), []);
  assert.deepEqual(signupData("When you join our services we collect your email. We collect your phone later to secure your account."), ["email"]);
  assert.deepEqual(signupData("Data we need to create your account. This may include your:\nDisplay name\nEmail address\nPassword\nUsage data\nGender"), ["email","name","password"]);
  assert.deepEqual(signupData("To create a standard account we require only a username and a password."), ["password","username"]);
});

test("Korean signup tables and section labels keep later verification and profile fields separate", () => {
  const lines = ["수집 목적\t수집 항목\t보유 및 이용 기간", "서비스 회원 가입 및 회원 관리\t이메일주소, 비밀번호\t탈퇴까지",
    "SNS 계정을 통한 회원 가입 및 회원 관리\t예시\t이름, 닉네임, 성별\t탈퇴까지", "연령 확인\t생년월일\t1년"];
  assert.deepEqual(signupData(lines.join("\n")), ["email","gender","name","password","username"]);
  assert.deepEqual(signupData("1) 회원가입 및 관리\n(휴대)전화번호, 닉네임, (등록 시) 이메일, (설정 시) 비밀번호\n[주소록] 성명, 주소"), ["email","password","phone","username"]);
});

test("incidental registration references do not leak surrounding fields into signup", () => {
  for (const clause of [
    "Forum users: profiles viewed, registration IP addresses, posts, pseudonym or real name, profile photo.",
    "Full name, email and social media usernames. Data is deleted after a participant's registration becomes inactive.",
    "To review applicants: full name and email. We retain data until the applicant's registration ends.",
    "You may supply your name when registering for a weekly meeting.",
  ]) assert.deepEqual(signupData(clause), []);
  assert.deepEqual(signupData("When you join our service, we collect your email. Depending on your country, you may also have the option to provide your phone number."), ["email","phone"]);
  assert.deepEqual(signupData("When you join our service, we collect your email. You may also have the option to provide your phone number for marketing."), ["email"]);
});

test("conditional account contact details stay with signup, separate from later charges", () => {
  const text = "When you register for an account, we collect contact information. Depending on subscription level, this contact information may include your full name, email address and telephone number. To purchase a plan, provide payment details.";
  assert.deepEqual(signupData(text), ["contact information","email","name","phone"]);
  const fields = analyzePolicy(text).find(f => f.data.includes("phone"))!;
  assert(fields.conditions.includes("conditional") && fields.conditions.includes("examples"));
  for (const subject of ["When you create an account, we do not collect contact information.",
    "When you create an account, we collect your name. For marketing we collect contact information."]) {
    assert(!signupData(subject + " This contact information may include your telephone number.").includes("phone"));
  }
});

test("account creation lists stop before paid upgrades and unrelated data", () => {
  const title = "Information needed to create an account\nThis includes information that is needed for us to create an account for you:";
  const list = "\nIdentifiers, including first and last name and email address\nYour password (stored in hashed form) - please use a strong and unique password\nIf you upgrade your account, we collect:\nBilling address and telephone number";
  assert.deepEqual(signupData(title + list), ["email","name","password"]);
  assert.deepEqual(signupData("Information needed to upgrade an account:" + list), []);
});
