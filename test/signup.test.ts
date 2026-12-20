import assert from "node:assert/strict";
import test from "node:test";
import { renderSignup, signupFields, signupLink } from "../src/signup.ts";

const base = new URL("https://www.shop.example.com/home");
const anchor = (href: string, label = "Create new account") => ({ href, label });

test("signup discovery uses a real link, preferring a registration path and removing referral tags", () => {
  const best = signupLink(base, [
    anchor("/campaign"), anchor("https://account.example.com/reg/?entry_point=private#fragment"),
    anchor("/sign-up"),
  ]);
  assert.equal(best?.href, "https://account.example.com/reg/");
  assert.equal(signupLink(base, [anchor("/start", "회원가입")])?.pathname, "/start");
  assert.equal(signupLink(base, [anchor("/users/new", "")])?.pathname, "/users/new");
  assert.equal(signupLink(base, []), undefined);
});

test("ignores unrelated, self, cross-site, credentialed, non-web and query-dependent targets", () => {
  assert.equal(signupLink(base, [
    anchor("#signup"), anchor("mailto:user@example.com"), anchor("javascript:void(0)"),
    anchor("https://external.test/signup"), anchor("https://private@example.com/reg/"),
    anchor("http://example.com/join"), anchor("/signup?invite_token=private"), anchor("/login"),
    anchor("/register", "Register for a webinar"), anchor("/join", "Subscribe to our newsletter"),
    anchor("https://example.com:4321/register"), anchor("/help", "Help"),
  ]), undefined);
  assert.equal(signupLink(new URL("https://one.github.io"), [anchor("https://two.github.io/signup")]), undefined);
});

const basic = { type: "text", label: "", hint: "", required: false, aria: null };

test("required, optional and missing markers stay distinct, including a combined contact field", () => {
  const fields = signupFields({
    identity: "Sign up", instructions: "Birthday", fields: [
      { ...basic, hint: "given-name", required: true },
      { ...basic, hint: "family-name", aria: "true" },
      { ...basic, label: "Mobile number or email", hint: "email", aria: "true" },
      ...["Month", "Day", "Year"].map(label => ({ ...basic, label, aria: "true" })),
      { ...basic, label: "Gender (optional)" },
      { ...basic, label: "City", aria: "false" },
      { ...basic, label: "Password", type: "password" },
      { ...basic, label: "Private text \x1b[31m", hint: "token" },
    ],
  });
  assert.deepEqual(fields, {
    required: ["first name", "last name", "email or phone", "birth date"],
    optional: ["gender", "city"], unknown: ["password"], unrecognized: 1,
  });
  const report = renderSignup({ fields }).join("\n");
  assert.match(report, /Unrecognized controls: 1/);
  assert.doesNotMatch(report, /Private|token|\x1b/);
});

test("plain asterisks and conflicting evidence remain unknown", () => {
  const fields = [
    { ...basic, label: "Email *" },
    { ...basic, label: "Phone (optional)", required: true },
    { ...basic, label: "Username", aria: "false", required: true },
  ];
  const form = { fields, identity: "Register", instructions: "" };
  assert.deepEqual(signupFields(form).unknown, ["email", "phone", "username"]);
  assert.deepEqual(signupFields({ ...form, instructions: "* indicates required fields" }).required, ["email"]);
});

test("recognizes Korean labels and explicit exceptions to a required-by-default form", () => {
  const fields = [
    { ...basic, label: "이름 (필수)" }, { ...basic, label: "휴대전화 또는 이메일" },
    { ...basic, label: "닉네임 [선택]" }, { ...basic, label: "성별 선택" },
  ];
  const form = { fields, identity: "회원가입", instructions: "" };
  assert.deepEqual(signupFields(form), {
    required: ["name"], optional: ["username"], unknown: ["email or phone", "gender"], unrecognized: 0,
  });
  const all = signupFields({ ...form, instructions: "All fields are required unless marked optional." });
  assert.deepEqual(all.required, ["name", "email or phone", "gender"]);
  assert.deepEqual(all.optional, ["username"]);
});

test("direct labels take precedence over shared context and verification hints", () => {
  const fields = signupFields({ identity: "Sign up", instructions: "", fields: [
    { ...basic, type: "email", label: "Email", description: "We never ask for your phone number.", required: true },
    { ...basic, label: "First name", legend: "Contact name and phone", required: true },
    { ...basic, label: "Last name", legend: "Contact name and phone", required: true },
    { ...basic, label: "Verification code sent to your phone", hint: "one-time-code" },
    { ...basic, label: "Verification code sent to your phone" },
    { ...basic, type: "password", label: "Email or phone password" },
    { ...basic, label: "Nickname", description: "Optional" },
    { ...basic, type: "radio", label: "Other", legend: "Gender", required: true },
  ] });
  assert.deepEqual(fields, { required: ["email", "first name", "last name", "gender"], optional: ["username"],
    unknown: ["password"], unrecognized: 2 });
});

test("negated required labels express optionality unless contradicted", () => {
  const fields = signupFields({ identity: "회원가입", instructions: "", fields: [
    { ...basic, label: "전화번호 (필수가 아닙니다)" },
    { ...basic, label: "이름 (필수 아님)", required: true },
    { ...basic, label: "Email (not required)" },
  ] });
  assert.deepEqual(fields.optional, ["phone", "email"]);
  assert.deepEqual(fields.unknown, ["name"]);
});

test("meeting and invitation links cannot win over account creation", () => {
  for (const label of ["Start a meeting", "Join a meeting", "회의 참여", "Join a team", "Join now"]) {
    assert.equal(signupLink(base, [anchor("https://meet.example.com/join", label)]), undefined);
  }
  assert.equal(signupLink(base, [anchor("/join", "Start a meeting"), anchor("/start", "Join Shop")])?.pathname, "/start");
  assert.equal(signupLink(base, [anchor("/join", "Register")])?.pathname, "/join");
  assert.equal(signupLink(base, [anchor("/join", "")]), undefined);
  assert.equal(signupLink(base, [anchor("/join", "Join an event")]), undefined);
});
