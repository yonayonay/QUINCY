import assert from "node:assert/strict";
import { stripVTControlCharacters } from "node:util";
import test from "node:test";
import { analyzeDocument } from "../src/policy.ts";
import { comparisonPolicy } from "../src/terms.ts";
import { compareSignup, type SignupComparison } from "../src/signup-comparison.ts";
import { renderVisit, describeTraffic, type Visit } from "../src/privacy-report.ts";
import type { SignupFields } from "../src/signup.ts";

function compare(text: string, required: string[], optional: string[] = [], unknown: string[] = []) {
  const fields: SignupFields = { required, optional, unknown, unrecognized: 0 };
  return compareSignup(fields, analyzeDocument(text));
}

test("normalizes names, combined contacts and address labels with one row per field", () => {
  const required = ["first name", "last name", "email or phone", "address"];
  const { rows } = compare("When you register, we collect your name, email, phone number, postal address and profile photo.",
    required, ["profile photo"]);
  assert.deepEqual(rows.map(row => row.field), [...required, "profile photo"]);
  assert(rows.every(row => row.signal === "MATCH"));
  assert.equal(rows[2].policy, "Both listed at signup");
  assert.equal(rows[4].form, "Optional");
});

test("one disclosed contact option does not cover both choices or imply both are required", () => {
  const { rows } = compare("At signup, we require an email address.", ["email or phone"]);
  assert.deepEqual(rows, [
    { field: "email or phone", form: "Required", policy: "No signup match for phone", signal: "REVIEW" },
  ]);
});

test("a required contact choice needs more than examples for a match", () => {
  const text = "At signup we collect details such as your email address or phone number.";
  const choice = ["email or phone"];
  const comparison = compare(text, choice);
  assert.deepEqual(comparison.rows, [
    { field: "email or phone", form: "Required", policy: "Examples only, requirement unclear", signal: "REVIEW" },
  ]);
  assert.match(report(comparison, 8), /Email or phone +Required +Examples only, requirement unclear +\x1b\[1;38;5;208m\[REVIEW\]/);
  assert.equal(compare(text, [], choice).rows[0].signal, "MATCH");
  assert.equal(compare(text, [], [], choice).rows[0].signal, "MATCH");
  assert.equal(compare(text + " When you register, you must provide either an email address or a phone number.", choice).rows[0].signal, "MATCH");
  const mixed = compare(text + " At signup we collect your email.", choice).rows[0];
  assert.equal(mixed.signal, "REVIEW");
  assert.equal(mixed.policy, "One option only in signup examples");
});

test("signup examples distinguish unclear timing, differences in precision and missing fields", () => {
  const { rows, note } = compare([
    "Details you give us when you sign up, like an email address, phone number or age.",
    "Information you provide, such as a name.",
  ].join("\n"), ["first name", "last name", "email or phone", "birth date", "gender", "password"]);
  assert.deepEqual(rows.map(row => [row.field, row.policy, row.signal]), [
    ["first name", "Name listed, timing unclear", "REVIEW"],
    ["last name", "Name listed, timing unclear", "REVIEW"],
    ["email or phone", "Examples only, requirement unclear", "REVIEW"],
    ["birth date", "Age only (less specific)", "REVIEW"],
    ["gender", "Not in signup examples", "REVIEW"],
    ["password", "Not in signup examples", "REVIEW"],
  ]);
  assert.match(note!, /examples may cover only some/);
});

test("a general name disclosure warrants review for required names until signup is explicit", () => {
  const names = ["first name", "last name"];
  const general = "We collect your name.";
  const colored = report(compare(general, names), 8);
  for (const field of ["First name", "Last name"]) {
    const line = colored.split("\n").find(line => line.includes(field));
    assert.match(line!, /Required +Name listed, timing unclear +\x1b\[1;38;5;208m\[REVIEW\]/);
  }
  assert.deepEqual(compare(general, [], ["first name"], ["last name"]).rows.map(row => row.signal), ["UNKNOWN", "UNKNOWN"]);
  assert(compare(general + " At signup we collect your name.", names).rows.every(row => row.signal === "MATCH"));
  assert(compare("We share your name with partners.", names).rows.every(row => row.signal === "UNKNOWN"));
});

test("a required birth date can warrant review for precision or for missing evidence", () => {
  const signal = (text: string) => compare(text, ["birth date"]).rows[0].signal;
  assert.equal(signal("At signup we collect your age."), "REVIEW");
  assert.equal(signal("At signup we collect details such as age and date of birth."), "MATCH");
  assert.equal(signal("At signup we collect details such as email."), "REVIEW");
  assert.equal(signal("We collect your age after registration."), "UNKNOWN");
  assert.equal(signal("At signup we collect your age. Your birth date is optional at signup."), "HIGH");
});

test("only required fields trigger review for omissions from signup examples", () => {
  const text = "At signup we collect details such as your email.";
  const { rows } = compare(text, ["city"], ["gender"], ["password"]);
  assert.deepEqual(rows.map(row => [row.field, row.signal]), [
    ["city", "REVIEW"], ["gender", "UNKNOWN"], ["password", "UNKNOWN"], ["email", "INFO"],
  ]);
  const colored = report(compare(text, ["gender", "password"]), 8);
  for (const field of ["Gender", "Password"]) {
    const row = colored.split("\n").find(line => line.includes(field));
    assert.match(row!, /Required +Not in signup examples +\x1b\[1;38;5;208m\[REVIEW\]/);
  }
});

test("an incomplete example does not hide a direct denial or turn one contact option into two", () => {
  const { rows } = compare("We collect details at registration such as an email. At signup, we never collect gender.",
    ["email or phone", "gender", "city"]);
  assert.deepEqual(rows.map(row => row.signal), ["HIGH", "REVIEW", "REVIEW"]);
  assert.match(rows[0].policy, /Does not collect gender/);
  assert.match(rows[1].policy, /No signup match for phone/);
  assert.equal(rows[2].field, "city");
});

test("a disclosure for first name alone cannot account for the family name", () => {
  const { rows } = compare("When you register, we collect your first name and email.", ["first name", "last name", "email"]);
  assert.deepEqual(rows.filter(row => row.signal === "REVIEW"), [
    { field: "last name", form: "Required", policy: "No collection match", signal: "REVIEW" },
  ]);
});

test("keeps requirement markers local to their field and avoids inferring optionality from may", () => {
  const { rows } = compare("At signup we collect your name, email address and an optional phone number. When you register we may collect your birth date.",
    ["email", "phone", "birth date", "name"]);
  assert.deepEqual(rows[0], { field: "phone", form: "Required", policy: "Optional at signup", signal: "HIGH" });
  assert.deepEqual(rows.slice(1).map(row => row.field), ["email", "birth date", "name"]);
  assert(rows.slice(1).every(row => row.signal === "MATCH"));
  assert.equal(compare("At signup, we collect your email for optional newsletters.", ["email"]).rows[0].signal, "MATCH");
});

test("flags explicit collection denials without confusing denials of sale or exceptions", () => {
  const { rows } = compare("At registration, we do not collect your phone number. We never sell email addresses.", ["phone", "email"]);
  assert.deepEqual(rows.map(row => row.signal), ["HIGH", "UNKNOWN"]);
  assert.equal(rows[0].policy, "Does not collect phone");
  for (const clause of [
    "We never collect phone numbers unless you opt in.",
    "At registration, we do not share email addresses with advertisers.",
    "When you register we do not collect phone numbers from partners.",
    "We may collect your email at signup if you ask us to.",
  ]) assert(!compare(clause, ["email", "phone"]).rows.some(row => row.signal === "HIGH"), clause);
});

test("Korean mixed clauses and signup tables preserve requirement overrides", () => {
  const mixed = compare("회원가입 시 이메일은 필수이며 전화번호는 선택 사항입니다.", ["phone"], ["email"]);
  assert.deepEqual(mixed.rows, [
    { field: "phone", form: "Required", policy: "Optional at signup", signal: "HIGH" },
    { field: "email", form: "Optional", policy: "Required at signup", signal: "REVIEW" },
  ]);
  const table = compare("수집 목적\t필수여부\t수집 항목\n회원가입\t선택\t전화번호, 생년월일\n배송\t필수\t자택 주소", ["phone", "birth date"]);
  assert.equal(table.rows.filter(row => row.signal === "HIGH").length, 2);
  assert(!table.rows.some(row => row.field.includes("address")));
});

test("a sharing mention cannot substitute for signup collection and later fields stay informational", () => {
  const { rows } = compare("At signup we collect your name and gender. We share your email with advertisers. We collect payment details and phone numbers for purchases.",
    ["name", "email", "phone"], ["birth date"], ["username"]);
  assert.deepEqual(rows.filter(row => row.signal === "REVIEW").map(row => [row.field, row.form, row.policy]), [
    ["email", "Required", "No collection match"],
    ["phone", "Required", "Listed outside signup only"],
    ["birth date", "Optional", "No collection match"],
    ["username", "Unknown", "No collection match"],
  ]);
  assert.deepEqual(rows.at(-1), { field: "gender", form: "Not shown", policy: "Listed at signup", signal: "INFO" });
});

test("without a signup list, only a field with collection evidence warrants a timing review", () => {
  for (const text of ["", "We share email with partners.", "We collect device information and IP addresses.",
    "At registration we collect your IP address."]) {
    const { rows } = compare(text, ["email", "phone"]);
    assert.equal(rows.length, 2);
    assert(rows.every(row => row.signal === "UNKNOWN"), text);
  }
  const { rows } = compare("We collect your email whenever you contact support.", ["email", "phone"]);
  assert.deepEqual(rows.map(row => [row.field, row.policy, row.signal]), [
    ["email", "Listed outside signup only", "REVIEW"],
    ["phone", "No signup list found", "UNKNOWN"],
  ]);
  assert.match(compare("We collect your email at signup.", []).note!, /No recognized signup fields/);
});

const visit: Visit = {
  destination: "shop.test", responses: [describeTraffic(new URL("https://shop.test"), null, {}, true)],
  inputs: [], persistentCookies: 0, sessionCookies: 0, incomplete: 0, storageKeys: 0, unreadBodies: 0,
  externalCookieSites: [],
};
function report(comparison: SignupComparison, depth = 1, width = 80) {
  return renderVisit({ ...visit, comparison: { source: "shop.test", ...comparison } }, depth, width);
}
const policy = "At signup we collect your email. Your phone number is optional at signup.";

test("summary colors reflect comparison findings independently of observed requests", () => {
  assert.match(report(compare(policy, ["phone"]), 8), /shop.test  \x1b\[1;31m\[HIGH\]/);
  assert.match(report(compare(policy, ["city"]), 8), /shop.test  \x1b\[1;38;5;208m\[REVIEW\]/);
  assert.match(report(compare(policy, ["email"]), 8), /shop.test  \x1b\[1;32m\[OK\]/);
});

test("color and plain tables have identical alignment and risk order", () => {
  const table = compare(policy + " At signup we collect gender.", ["email", "city", "phone"]);
  const plain = report(table);
  const color = report(table, 8);
  assert.equal(stripVTControlCharacters(color), plain);
  assert.match(color, /Optional at signup +\x1b\[1;31m\[HIGH\]/);
  assert.match(color, /No collection match +\x1b\[1;38;5;208m\[REVIEW\]/);
  assert.match(color, /Listed at signup +\x1b\[1;32m\[MATCH\]/);
  assert.match(color, /Listed at signup +\x1b\[1;90m\[INFO\]/);
  assert.match(report(table, 4), /No collection match +\x1b\[1;33m\[REVIEW\]/);
  const rows = plain.split("\n").filter(line => /^  \w.*\]$/.test(line));
  assert.deepEqual(rows.map(line => line.split(/\s+/)[1]), ["Phone", "City", "Email", "Gender"]);
  assert.equal(new Set(rows.map(line => line.indexOf("["))).size, 1);
});

test("narrow layouts preserve all fields, wrap policy evidence and show neutral uncertainty", () => {
  const table = compare("At signup we collect details like your name, email and phone.", ["email or phone"], ["password"]);
  const narrow = report(table, 8, 36);
  assert.match(narrow, /\x1b\[1;90m\[UNKNOWN\]/);
  for (const width of [32, 36, 55, 58, 64, 80]) {
    const text = stripVTControlCharacters(report(table, 8, width)).split("shop.test\n\n")[1].split("  Signup examples may")[0];
    assert(text.split("\n").every(line => line.length <= width), text);
    assert.match(text, /Email or phone/);
    assert.match(text, /Password/);
    assert.match(text, /\[REVIEW\]/);
    assert.match(text, /\[UNKNOWN\]/);
  }
});

test("unreadable and skipped policies still show form fields without claiming a match", () => {
  const fields = { required: ["email"], optional: ["phone"], unknown: ["name"], unrecognized: 1 };
  for (const status of ["unavailable", "skipped"] as const) {
    const comparison = compareSignup(fields, status);
    const text = renderVisit({ ...visit, signup: { fields }, comparison });
    assert.match(text, /Unrecognized controls: 1/);
    assert.deepEqual(comparison.rows.map(row => row.form), ["Required", "Optional", "Unknown"]);
    assert(comparison.rows.every(row => row.signal === "UNKNOWN"));
    assert.doesNotMatch(text, /\[MATCH\]|\[HIGH\]/);
  }
});

test("shared requirements apply to every named field and unrelated optional purposes do not change them", () => {
  for (const text of [
    "At signup, your email and phone number are optional.",
    "회원가입 시 이메일과 전화번호는 선택사항입니다.",
    "회원가입 시 이메일과 전화번호는 필수가 아닙니다.",
  ]) assert.deepEqual(compare(text, ["email", "phone"]).rows.map(row => row.signal), ["HIGH", "HIGH"]);
  const required = compare("At signup we require an email address and a phone number.", [], ["email", "phone"]);
  assert.deepEqual(required.rows.map(row => row.signal), ["REVIEW", "REVIEW"]);
  assert.equal(compare("회원가입 시 이메일은 필수가 아닙니다.", [], ["email"]).rows[0].signal, "MATCH");
  assert.equal(compare("At signup we collect your email for optional marketing.", ["email"]).rows[0].policy, "Listed at signup");
  assert.equal(compare("At signup we collect your email and an optional phone number.", ["email"]).rows[0].signal, "MATCH");
});

test("contact alternatives and two separate controls carry different obligations", () => {
  for (const text of [
    "At signup you must provide either an email address or a phone number.",
    "회원가입 시 이메일 또는 전화번호 중 하나는 필수입니다.",
  ]) {
    assert.equal(compare(text, ["email or phone"]).rows[0].signal, "MATCH");
    assert.equal(compare(text, [], ["email or phone"]).rows[0].signal, "REVIEW");
    assert.deepEqual(compare(text, ["email", "phone"]).rows.map(row => row.signal), ["REVIEW", "REVIEW"]);
  }
  const optional = "At signup, your email is optional. At signup, your phone number is optional.";
  assert.equal(compare(optional, ["email or phone"]).rows[0].signal, "REVIEW");
  assert.equal(compare("At signup, we require both email and phone.", ["email or phone"]).rows[0].signal, "REVIEW");
  assert.equal(compare("At signup, email or phone is optional.", ["email or phone"]).rows[0].signal, "HIGH");
});

test("conflicting parent and detail evidence stays visible and excludes terms", () => {
  const document = (source: string, text: string) => ({
    kind: "Privacy policy" as const, source, clauses: null, ...analyzeDocument(text),
  });
  const merged = comparisonPolicy([
    document("Overview", "At signup we require your phone number. At signup we collect email."),
    document("Details", "Your phone number is optional at signup. At signup we do not collect email."),
    { ...document("Terms", "We require a name at signup."), kind: "Terms of service" },
  ]);
  assert(merged);
  assert.equal(merged.source, "Overview + Details");
  const rows = compareSignup({ required: ["phone", "email"], optional: [], unknown: [], unrecognized: 0 }, merged).rows;
  assert.deepEqual(rows.map(row => [row.signal, row.policy]), [
    ["REVIEW", "Conflicting requirements"], ["REVIEW", "Conflicting collection statements"],
  ]);
});

test("an explicit option to omit a required field is a conflict in either language", () => {
  for (const text of [
    "회원가입 시 전화번호는 입력하지 않아도 됩니다.",
    "회원가입 시 전화번호를 수집하지만 입력하지 않아도 됩니다.",
    "회원가입 시 전화번호는 필수가 아닙니다.",
    "At signup, we collect your phone number, but you can leave this field blank.",
    "At signup we collect your phone number only if you choose to provide it.",
  ]) {
    const row = compare(text, ["phone"]).rows[0];
    assert.equal(row.signal, "HIGH", text);
    assert.equal(row.policy, "Optional at signup");
  }
});

test("a Korean exception naming one field does not change the entire list", () => {
  const text = "회원가입 시 이메일, 전화번호를 수집하지만 전화번호는 입력하지 않아도 됩니다.";
  const rows = compare(text, ["email", "phone"]).rows;
  assert.deepEqual(rows.map(row => [row.field, row.signal]), [["phone", "HIGH"], ["email", "MATCH"]]);
});
