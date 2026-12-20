import type { PolicyCategory } from "./core/categories.ts";
import { normalizeOptional, requirementMarkers, withoutOptionalPurpose } from "./core/requirements.ts";

// Keep document text local. Findings contain only fixed labels, never quoted page text.
type Pattern<Label extends string = string> = [label: Label, pattern: RegExp];

const fields: Pattern<PolicyCategory>[] = [
  ["name", /\bnames?\b|이름|성명/i],
  ["first name", /\b(?:first|given) names?\b/i],
  ["last name", /\b(?:(?:last|family) names?|surnames?)\b/i],
  ["username", /\b(?:user ?names?|nicknames?|screen names?|account IDs?|(?:user|account|GitHub) handles?)\b|사용자명|아이디|닉네임/i],
  ["email", /\be-?mails?\b|이메일|전자우편/i],
  ["phone", /\b(?:(?:mobile|cell|tele)?phone|mobile)(?: numbers?)?\b|전화번호|휴대폰|휴대전화/i],
  ["password", /\bpasswords?\b|비밀번호/i],
  ["birth date", /\b(?:birth ?(?:dates?|days?)|dates? of birth)\b|생년월일|생일/i],
  ["age", /\bage\b|연령|나이/i],
  ["gender", /\bgender\b|성별/i],
  ["postal address", /\b(?:(?:street|postal|mailing|shipping|home|billing|residential) |your )address(?:es)?\b|거주지|(?<!이메일 )주소(?!록)|배송지/i],
  ["postal code", /\b(?:postal|zip) codes?\b|우편번호/i],
  ["country", /\bcountry\b|국가|거주국/i],
  ["city", /\bcity\b|도시/i],
  ["organization", /\b(?:company name|organization name|employer)\b|회사명|소속/i],
  ["government ID", /\b(?:(?:government[- ]issued|government|national|tax) (?:ID|identification)|social security numbers?|passports?|driver'?s? licen[cs]e)s?\b|주민등록번호|여권번호|운전면허번호|신분증/i],
  ["payment details", /\b(?:payment (?:details|information|data)|credit cards?|bank accounts?|card numbers?)\b|결제 ?정보|카드번호|계좌번호/i],
  ["health data", /\b(?:health|medical) (?:information|records?|data|conditions?)\b|건강 ?정보|의료 ?정보|진료기록/i],
  ["biometrics", /\b(?:biometrics?|fingerprints?|face scans?|facial recognition)\b|생체 ?정보|지문 ?정보|얼굴 ?인식/i],
  ["precise location", /\b(?:precise|exact|GPS|real[- ]time) (?:geo)?location\b|\bGPS coordinates\b|정확한 위치|정밀 ?위치|GPS ?정보/i],
  ["location", /\b(?:geo)?location\b|위치 ?정보/i],
  ["contacts", /\b(?:contacts|address book|contact lists?)\b|주소록|연락처 목록/i],
  ["connections", /\b(?:friends|followers|social connections)\b|친구 목록|팔로워/i],
  ["photos", /\b(?:photos?|photographs?|profile pictures?)\b|사진/i],
  ["messages", /\b(?:private |direct )?messages?\b|메시지 내용|대화 내용/i],
  ["IP address", /\bIP address(?:es)?\b|IP ?주소/i],
  ["device ID", /\bdevice (?:IDs?|identifiers?)\b|기기 ?식별자|단말기 ?식별번호/i],
  ["advertising ID", /\b(?:advertising|ad) (?:IDs?|identifiers?)\b|광고 ?식별자/i],
  ["device information", /\bdevice (?:information|data|details)\b|기기 ?정보/i],
  ["cookies", /\bcookies?\b|쿠키/i],
  ["browsing history", /\b(?:browsing|search|web) (?:history|activity|data)\b|방문 ?기록|검색 ?기록/i],
  ["usage activity", /\b(?:usage (?:information|activity|data)|your activity|activity (?:data|information))\b|서비스 이용 ?기록|이용 ?내역/i],
  ["transaction history", /\b(?:purchase|order|transaction) (?:history|information|data)\b|구매 ?내역|거래 ?내역/i],
];

const recipients: Pattern[] = [
  ["advertisers", /\b(?:advertisers?|(?:ad|advertising|marketing) (?:partners?|networks?|companies|vendors?))\b|광고주|광고 ?(?:업체|파트너|네트워크)|마케팅 ?업체/i],
  ["data brokers", /\bdata brokers?\b|데이터 브로커/i],
  ["analytics providers", /\b(?:analytics|measurement) (?:partners?|providers?|vendors?|companies)\b|분석 ?(?:업체|파트너)/i],
  ["payment processors", /\bpayment (?:processors?|providers?|partners?)\b|결제 ?대행(?:사|업체)/i],
  ["service providers", /\b(?:service providers?|(?<!payment )processors|(?<!marketing )(?<!measurement )vendors?)\b|서비스 제공(?:업체|자)|수탁자|위탁업체/i],
  ["affiliates", /\b(?:affiliates?|subsidiaries|group companies|other \w+ companies)\b|계열사|관계사/i],
  ["researchers", /\bresearchers?\b|연구기관|연구자/i],
  ["authorities", /\b(?:law enforcement|government agencies|authorities)\b|수사기관|정부기관/i],
  ["partners", /\b(?:partners?|business partners?)\b|제휴사|파트너/i],
  ["third parties", /\bthird[- ]part(?:ies|y)\b|제\s*3\s*자|제삼자/i],
];

const sensitive = new Set(["government ID", "biometrics", "health data", "precise location", "payment details"]);
const identifying = new Set(["name", "first name", "last name", "email", "phone", "contact information", "postal address", "birth date", "location", "contacts", "messages", "password"]);
const signup = /\b(?:sign(?:ing)?[- ]?up|register(?:ing)?|registration|account (?:creation|setup)|(?:creat(?:e|ing)|open(?:ing)?|set(?:ting)? up) (?:an?|your|the) (?:new )?account)\b|회원\s*가입|계정\s*(?:생성|등록)/i;
const laterActivity = /\b(?:after|since|following) (?:(?:you|they|users?) )?(?:sign(?:ing)?[- ]?up|register(?:ing)?|registration|account creation|(?:creat(?:e|ing)|open(?:ing)?|set(?:ting)? up) (?:an?|your|the) (?:new )?account)\b|회원\s*가입\s*(?:이후|후)/i;
const otherSignup = /\b(?:sign(?:ing)?[- ]?up|register(?:ing)?|registration) for (?:an? |our |the )?(?:newsletters?|webinars?|events?|marketing emails?)\b|\b(?:newsletter|webinar|event) (?:sign[- ]?up|registration)\b|(?:뉴스레터|이벤트|웨비나)\s*(?:회원\s*)?가입/i;
const providedExamples = /^(?:the )?(?:information|data|details)(?: and content)? (?:that )?you (?:provide(?: to us)?|give us),?\s+(?:such as|like|including|for example)\b/i;
const collect = /\b(?:we (?:also |automatically |may |will |can )*(?:collect|gather|obtain|receive|record|request|require|ask (?:you )?for)|(?:is|are) (?:automatically )?collected)\b|수집(?:하|합|할|해|되|됩|항목|[ :])/i;
const disclose = /\b(?:we (?:also |may |might |can |will |sometimes |only )*(?:share|disclose|transfer|provide|give|sell)|(?:is|are|may be|can be|will be) (?:shared|disclosed|transferred|sold))\b/i;
const koreanShare = /(?:제공|공유|판매|전달)(?:하|합|할|해|되|됩|합니다|[ :])/;
const negative = /\b(?:not|never|cannot|no longer|don['’]t|doesn['’]t|won['’]t|can['’]t|neither|without sharing|no (?:personal )?(?:data|information))\b|(?:제공|공유|수집|판매|전달)하지\s*않|(?:제공|수집|판매)\s*(?:없|안)/i;
const nonPersonal = /\b(?:aggregated?|anonymi[sz]ed|de-?identified|non-personal)\b|익명화|비식별|통계성/i;
const genericData = /\b(?:data|information|details|identifiers)\b|개인정보|개인 정보/i;

function atRegistration(text: string) {
  if (/\bregistration (?:IP|becomes?|becoming|ends|expires)\b/i.test(text)) return false;
  if (/\b(?:register(?:ing)?|registration|sign(?:ing)?[- ]?up) (?:for|to attend) (?:[\w-]{1,24} ){0,4}(?:meetings?|conferences?|webinars?|workshops?|events?|recordings?|newsletters?)\b/i.test(text)) return false;
  // Normalize timing only. "After you join" must still hit the later-activity exclusion.
  const timing = text.replace(/\bjoin(ing)? (?:our|the|this) (?:services?|platform|app|site)\b/gi,
    (_, ing) => ing ? "signing up" : "sign up")
    .replace(/\bcreate or update (?:an?|your) /gi, "create an ")
    .replace(/\b((?:creat(?:e|ing)|open(?:ing)?|set(?:ting)? up) (?:an?|your|the) )(?:[\w'-]{1,32} ){1,3}account\b/gi, "$1account");
  return signup.test(timing) && !laterActivity.test(timing) && !otherSignup.test(timing);
}

export interface PolicyFinding {
  action: "At signup" | "Account details" | "Other collection" | "Sharing" | "Sale" | "Listed recipients";
  data: string[];
  recipients: string[];
  conditions: string[];
  priority: "HIGH" | "REVIEW";
}

export interface PolicyDocument {
  source: string;
  findings: PolicyFinding[] | null;
  coverage?: { truncated: boolean; skippedClauses: number };
}

export interface SignupRules {
  required: string[];
  optional: string[];
  excluded: string[];
}

function categories(text: string) {
  const clean = text.replace(/\b(?:domain|device|business|file|product|host|brand) names?\b/gi, "")
    .replace(/\b(?:mobile|cell) phone (?:model|device)\b/gi, "")
    .replace(/\bmobile (?=(?:device|browser|operating system|app|platform)\b)/gi, "")
    .replace(/\buser name\b/gi, "username").replace(/(이메일|전자우편)\s*주소/g, "$1")
    .replace(/IP\s*주소/gi, "IP address")
    .replace(/\bfirst and last names?\b/gi, "full name");
  const names = fields.filter(([label, re]) => re.test(label === "name"
    ? clean.replace(/\b(?:organization|company|first|last|given|family) names?\b/gi, "") : clean)).map(([label]) => label);
  if (!names.length && /\bcontact (?:information|details)\b|연락처/i.test(clean)) return ["contact information"];
  return names.filter(name => name !== "location" || !names.includes("precise location"));
}

function recipientsOf(text: string) {
  const names = recipients.filter(([, re]) => re.test(text)).map(([label]) => label);
  // A phrase such as "third-party advertising partners" describes one recipient.
  const specific = names.filter(name => name !== "partners" && name !== "third parties");
  return specific.length ? specific : names;
}

function conditions(text: string) {
  const result = [];
  if (/\b(?:may|might|can)\b|할 수 있/i.test(text)) result.push("possible");
  const fields = withoutOptionalPurpose(text);
  if (fields !== text) result.push("optional purpose");
  if (/\b(?:optional(?:ly)?|choose to)\b|선택/i.test(fields)) result.push("optional items");
  if (/\b(?:such as|for example|e\.g\.|examples? include|including)\b|(?:,|\b(?:information|data|details))\s+like\b|예를 들어|예시/i.test(text)) result.push("examples");
  if (/\b(?:paid (?:plans?|subscriptions?|accounts?)|paying customers?)\b|유료 (?:회원|가입|구독)/i.test(text)) result.push("paid service");
  if (/\b(?:you (?:ask|direct|request)|your request)\b|요청에 따라/i.test(text)) {
    result.push("at your request");
  } else if (/\bwithout (?:your )?(?:consent|permission)\b|동의 없이/i.test(text)) {
    result.push("without consent");
  } else if (/\b(?:consent|permission|opt[- ]in|you (?:agree|authorize))\b|동의/i.test(text)) {
    result.push("with consent");
  } else if (/\b(?:legal requests?|required by law|comply with (?:applicable )?law)\b|법령|법률에 따라/i.test(text)) {
    result.push("legal condition");
  } else if (/\b(?:if|unless|only when)\b|경우에|경우에만/i.test(text)) result.push("conditional");
  return result;
}

function priority(action: PolicyFinding["action"], data: string[], targets: string[]): PolicyFinding["priority"] {
  if (action === "Sale" || data.some(item => sensitive.has(item))) return "HIGH";
  if (action === "Sharing" && (data.some(item => identifying.has(item)) || targets.includes("data brokers"))) return "HIGH";
  return "REVIEW";
}

function sharing(text: string) {
  const english = disclose.exec(text);
  if (english) {
    const after = text.slice(english.index + english[0].length);
    const passive = /(?:shared|disclosed|transferred|sold)$/i.test(english[0]);
    const sale = /(?:sell|sold)$/i.test(english[0]);
    const separator = [...after.matchAll(/\b(?:with|to)\s+/gi)].find(match =>
      !/^(?:share|provide|give|use|help|comply|process|allow|enable|deliver|contact)\b/i.test(after.slice(match.index + match[0].length)));
    let subject = passive ? text.slice(0, english.index) : after.slice(0, separator?.index);
    let target = separator ? after.slice(separator.index + separator[0].length) : "";
    // "We provide vendors with X" and "We provide X to vendors" have opposite word order.
    if (/\b(?:provide|give)$/i.test(english[0]) && recipientsOf(subject).length && !categories(subject).length) {
      [subject, target] = [target, subject];
    }
    const example = target.match(/,\s*(?:including|such as)\s+(.+)/i);
    if (example && !categories(subject).length) subject += " " + example[1];
    target = target.split(/\b(?:when|if|unless|so that|in order to|for the purpose of|in response to)\b/i, 1)[0];
    const data = categories(subject);
    const to = recipientsOf(target);
    if ((!sale && !to.length) || (!data.length && !genericData.test(subject))) return;
    return { sale, data, to };
  }
  if (koreanShare.test(text) && !/로부터|에게서|제공받아/.test(text) && /(?:에게|에 |와 |과 |제\s*3\s*자)/.test(text)) {
    const to = recipientsOf(text);
    const data = categories(text);
    const sale = /판매/.test(text);
    if ((sale || to.length) && (data.length || genericData.test(text))) return { sale, data, to };
  }
  return undefined;
}

// Keep leading conditions with their verb. Split independent claims before
// looking for categories, so collection fields cannot leak into a sharing claim.
function statements(line: string) {
  const clauses = line.replace(/\be\.g\./gi, "for example")
    .replace(/\s+and\s+((?:do not|don['’]t|never) (?:collect|share|sell|disclose|transfer)\b)/gi, ";we $1")
    .split(/[.!;。！？]+|\b(?:but|however)\b|,\s+(?=not (?!required\b))|\s+(?:and|or)\s+(?=we\b)|(?<=하고|하며|하지만|않으며|않고|않지만),?\s+(?=.{0,100}(?:수집|제공|공유|판매|전달))/i);
  return clauses.flatMap(clause => {
    if (clause.length > 1200) return [clause];
    const coordinated = clause.match(/^(.*?\bwe (?:may |can |will )?(?:collect|share|sell|disclose|gather)\b.*?)\s+and\s+((?:may |can |will )?(?:share|disclose|sell|transfer|collect)\b.*)$/i);
    if (coordinated && !negative.test(coordinated[1])) {
      const prefix = coordinated[1].match(/^.*?\bwe (?:may |can |will )?/i)![0];
      return [coordinated[1], prefix + coordinated[2]];
    }
    const pairs = clause.match(/^(.*?\bwe (?:may |can |will )?(?:share|disclose|transfer) )(.{1,300}?\b(?:with|to) .{1,150}?)\s+and\s+(.{1,150}?\b(?:with|to) .{1,150})$/i);
    if (pairs && categories(pairs[3]).length) return [pairs[1] + pairs[2], pairs[1] + pairs[3]];
    return [clause];
  });
}

// Accept a table only when column headings connect the field list to a
// specific recipient or collection purpose. Each row is independent.
function tableColumns(cells: string[]) {
  const fields = cells.findIndex(cell => /^(?:(?:personal )?(?:information|data)(?: (?:shared|collected|provided|disclosed))?|(?:수집|제공)(?:하는|되는|할)?\s*(?:개인정보(?:의)?\s*)?항목)$/i.test(cell));
  const recipient = cells.findIndex(cell => /^(?:recipients?|third parties|제공\s*받는\s*(?:자|업체)|제공\s*대상)$/i.test(cell));
  const purpose = cells.findIndex(cell => /^(?:purpose|collection purpose|수집(?:\s*및\s*이용)?\s*(?:목적|시기|시점)|구분)$/i.test(cell));
  if (fields !== -1 && (recipient !== -1 || purpose !== -1)) return { fields, recipient, purpose, width: cells.length };
  return undefined;
}

// Only attach requirements to the fields they modify. "May collect" does
// not tell us whether a visitor can leave a control blank.
function recordRequirements(rules: SignupRules, text: string, data: string[]) {
  text = withoutOptionalPurpose(text);
  if (/\b(?:if|unless|except|depending|may be)\b|경우|제외/i.test(text)) return;
  const mark = (part: string, items: string[]) => {
    const { required, optional } = requirementMarkers(part, "policy");
    if (required) rules.required.push(...items);
    if (optional) rules.optional.push(...items);
  };
  if (/\bor\b|또는|혹은/i.test(text)) {
    if (data.length === 2 && data.includes("email") && data.includes("phone") && !conditions(text).includes("examples")) {
      mark(text, ["email or phone"]);
    }
    return;
  }
  // A named exception after a collection list applies only to the items
  // repeated in the exception. An unnamed exception retains the original list.
  const exception = text.split(/수집하지만|수집하나|수집하되/)[1];
  if (exception && data.length > 1) {
    const named = categories(exception).filter(item => data.includes(item));
    if (named.length) {
      mark(exception, named);
      return;
    }
  }
  const shared = /\b(?:are (?:both )?(?:optional|required|mandatory|not required)|we require|must provide)\b/i.test(text) ||
    /(?:과|와|및|,).{0,80}(?:필수|선택)/.test(text);
  const markers = text.match(/\b(?:not required|optional|required|mandatory|we require|must provide)\b|필수|선택/gi);
  if (data.length === 1 || (shared && markers?.length === 1) || /^\s*\[(?:필수|선택)\]/.test(text) ||
      /(?:^|\t)(?:(?:required|optional)(?: fields?)?|필수|선택)\s*[:：\t]/i.test(text)) {
    mark(text, data);
    return;
  }
  for (const part of text.split(/[,/·]|\band\b|및|이며|이고/i)) {
    const items = categories(part).filter(item => data.includes(item));
    if (items.length === 1 && !/\b(?:are|both)\b/i.test(part)) mark(part, items);
  }
}

function recordExclusion(rules: SignupRules, clause: string) {
  if (/\b(?:if|unless|except|until|without|for|from|during|when using|but)\b|경우|다만|동의|제외|이용 시/i.test(clause)) return;
  if (!/\bwe (?:never|do not|don['’]t) collect\b|수집하지\s*않/i.test(clause)) return;
  if (!atRegistration(clause) && !/^(?:we (?:never|do not|don['’]t) collect (?:your )?(?:phone numbers?|email addresses?|birth dates?|passwords?|gender|age))$/i.test(clause)) return;
  const data = categories(clause);
  if (data.length === 1) rules.excluded.push(data[0]);
}

export const policyTextLimit = 800_000;

type DocumentScan = {
  rules: SignupRules;
  coverage: NonNullable<PolicyDocument["coverage"]>;
  add: (action: PolicyFinding["action"], data: string[], to: string[], qualifiers: string[]) => void;
};

function scanTableRow(line: string, cells: string[], columns: NonNullable<ReturnType<typeof tableColumns>>,
  { rules, add }: DocumentScan) {
  if (negative.test(line) || nonPersonal.test(line)) return;
  const data = categories(cells[columns.fields]);
  if (columns.recipient >= 0 && data.length) {
    const to = recipientsOf(cells[columns.recipient]);
    add("Sharing", data, to.length ? to : ["unclassified recipient"], conditions(line));
  } else if (data.length && atRegistration(cells[columns.purpose])) {
    add("At signup", data, [], conditions(line));
    recordRequirements(rules, line, data);
  }
}

export const registrationHeading = /^(?:\d+[.)]\s*)?(?:\[[^\]\t]{0,38}회원\s*가입\s*시\]|(?:개인|일반)?\s*회원\s*가입\s*(?:시|및\s*(?:회원\s*)?관리)|계정\s*생성\s*시)\s*[:：]?$/;

function signupListItem(item: string) {
  if (item.length > 320 || /[.!?。！？\t]|(?:가입\s*후|배송\s*시|제공받는|거부|미수집|수집하지|제외|않습니다|이용\s*시)/.test(item)) return [];
  if (negative.test(item) || disclose.test(item) || koreanShare.test(item) || nonPersonal.test(item)) return [];
  return categories(item);
}

function scanList(lines: string[], i: number, { rules, add }: DocumentScan) {
  const line = lines[i];
  // Some policies introduce an account field list with a separate sentence.
  const accountDetails = /\binformation (?:that is )?needed (?:for [\w-]{1,35} )?to create (?:an?|your) account\b[^.!?]{0,110}:$/i.test(line);
  const examples = /\b(?:we need to create|(?:data|information) (?:required|collected) (?:to create|when you sign up))\b/i.test(line) &&
      /\b(?:may include (?:your|the following)|we (?:require|collect) the following):$/i.test(line);
  if ((accountDetails || examples) && atRegistration(line) && !negative.test(line) && !disclose.test(line)) {
    const data = new Set<string>();
    for (const item of lines.slice(i + 1, i + 17)) {
      if (item.length > 120 || /[.!?:\t]|after|support|marketing|usage|payment|upgrad|billing/i.test(item) ||
          negative.test(item) || disclose.test(item) || signup.test(item)) break;
      const fields = categories(item);
      if (!fields.length) break;
      for (const field of fields) data.add(field);
    }
    if (data.size) add("At signup", [...data], [], examples ? ["examples"] : []);
    return;
  }
  const [heading, fields] = line.split("\t");
  if (registrationHeading.test(heading) && atRegistration(heading)) {
    // Without a table header, consume only the paired cell or the immediately
    // following list. A second line needs an explicit field-group marker.
    let cursor = i + 1;
    for (let group = 0; group < 3; group++) {
      let item = fields ?? lines[cursor++];
      if (!item || (group && !/^(?:\[(?:필수|선택)\]|[•·▪–-])/.test(item))) break;
      // A bold requirement marker can be on its own line before a list.
      if (!fields && /^\[(?:필수|선택)\]$/.test(item)) {
        const next = lines[cursor++];
        if (!next || next.startsWith("[")) break;
        item += " " + next;
      }
      const data = signupListItem(item);
      if (!data.length) break;
      add("At signup", data, [], conditions(item));
      recordRequirements(rules, item, data);
      if (fields) break;
    }
    return;
  }
  // Explicit list introductions scope only the short items immediately below them.
  const recipientList = /(?:who we share (?:your )?(?:information|data) with|recipients of (?:your )?(?:information|data)|제\s*3\s*자 제공 대상)\s*[:：]$/i.test(line);
  const fieldList = /(?:we collect(?: the following(?: (?:information|data))?| these details| at (?:sign[- ]?up|registration)| when you (?:sign up|register))?|수집 ?항목)\s*[:：]$/i.test(line);
  if ((fieldList || recipientList) && !negative.test(line)) {
    const items = new Set<string>();
    const atSignup = fieldList && atRegistration(line);
    for (let j = i + 1; j < Math.min(i + 17, lines.length); j++) {
      const item = lines[j];
      if (item.length > 100 || /[.!?:。]/.test(item) || negative.test(item) || disclose.test(item) || collect.test(item) || signup.test(item)) break;
      const names = recipientList ? recipientsOf(item) : categories(item);
      if (!names.length) break;
      if (atSignup) recordRequirements(rules, item, names);
      for (const name of names) items.add(name);
    }
    if (items.size && recipientList) add("Listed recipients", [], [...items], conditions(line));
    if (items.size && fieldList) add(atSignup ? "At signup" : "Other collection", [...items], [], conditions(line));
  }
}

// Carry a short, explicit account-creation context across sentences in the
// same paragraph. Avoid borrowing unrelated fields from the next purpose.
function scanAccountParagraph(line: string, { add, rules }: DocumentScan) {
  if (line.length > 2400 || !/\b(?:accounts?|join(?:ing)? (?:our|the|this) (?:services?|platform|app|site))\b/i.test(line)) return;
  const parts = line.split(/[.!?]\s+/).slice(0, 6);
  let remaining = 0;
  let contactList = false;
  for (const part of parts) {
    if (laterActivity.test(part) || otherSignup.test(part) ||
        /\b(?:after|since|following|newsletter|purchases?|billing|advertising|contact support|marketing)\b/i.test(part)) break;
    const creating = atRegistration(part) || /\bcreation of accounts\b/i.test(part);
    const followsContact = contactList;
    contactList = creating && !negative.test(part) && !disclose.test(part) &&
      /\bwe collect (?:your )?contact (?:information|details)$/i.test(part);
    if (creating) remaining = 3;
    else if (--remaining < 0) continue;
    if (negative.test(part) || disclose.test(part)) continue;
    if (followsContact && /^(?:depending on [^,]{1,50}, )?(?:this contact information|these contact details) may include\b/i.test(part)) {
      const fields = categories(part).filter(name => ["email", "phone", "name", "first name", "last name"].includes(name));
      if (fields.length) add("At signup", fields, [], ["conditional", "examples"]);
    }
    const optional = part.match(/\byou (?:can (?:choose to )?provide|may (?:also )?have the option to (?:add|provide)) (?:an? |your )?(?:external )?(email address|name|phone number)\b/i);
    if (optional) {
      const data = categories(optional[1]);
      add("At signup", data, [], ["optional items"]);
      if (/option to (?:add|provide)|choose to provide/i.test(part)) rules.optional.push(...data);
    }
    if (/\b(?:phone numbers?|email addresses)(?: provided)? are (?:saved|stored)\b/i.test(part) &&
        /\bverification codes?\b/i.test(part)) {
      const data = categories(part).filter(field => field === "phone" || field === "email");
      if (data.length) add("At signup", data, [], ["conditional"]);
    }
  }
}

function scanStatement(raw: string, { coverage, rules, add }: DocumentScan) {
  const clause = raw.replace(/\s+/g, " ").trim().replace(/^[•·▪–-]\s*/, "");
  if (raw.length > 1200) {
    coverage.skippedClauses++;
    return;
  }
  if (!clause || clause.includes("?") || nonPersonal.test(clause)) return;
  if (negative.test(clause)) {
    recordExclusion(rules, clause);
    return;
  }
  const qualifiers = conditions(clause);
  const transfer = sharing(clause);
  if (transfer) {
    add(transfer.sale ? "Sale" : "Sharing", transfer.data, transfer.to, qualifiers);
    return;
  }
  if (disclose.test(clause) || koreanShare.test(clause)) return;
  const atSignup = atRegistration(clause);
  const account = /\bprovide for your account\b/i.test(clause);
  if (/\b(?:information|data) we collect (?:to|for|is|may|can)\b/i.test(clause)) return;
  const signupInput = atSignup && /\b(?:provide|supply|you give us|you register (?:a |your )?(?:phone number|email address)|submit|enter|required|require|ask|must|optional|mandatory)\b|수집|필수|선택|입력|[:：]/i.test(clause);
  if (!collect.test(clause) && !account && !signupInput && !providedExamples.test(clause)) return;
  // An age threshold is an eligibility condition, not a request for age.
  const subject = clause.replace(/\b(?:\d{1,3} (?:years? )?(?:of age|old)|(?:the )?age of \d{1,3}|minimum age (?:of |is )?\d{1,3})\b/gi, "");
  const data = categories(subject.split(/\b(?:in order to|to provide (?:you|our|the)|to help|to improve|to contact)\b/i, 1)[0]);
  if (atSignup) recordRequirements(rules, clause, data);
  if (data.length) add(atSignup ? "At signup" : account ? "Account details" : "Other collection", data, [], qualifiers);
}

export function analyzeDocument(text: string) {
  const coverage = { truncated: text.length > policyTextLimit, skippedClauses: 0 };
  const results = new Map<string, PolicyFinding>();
  const rules: SignupRules = { required: [], optional: [], excluded: [] };
  function add(action: PolicyFinding["action"], data: string[], to: string[], qualifiers: string[]) {
    const finding = { action, data, recipients: to, conditions: qualifiers, priority: priority(action, data, to) };
    results.set(JSON.stringify(finding), finding);
  }
  const scan = { rules, coverage, add };
  const lines = text.slice(0, policyTextLimit)
    .replace(/https?:\/\/[^\s]+|[\w.+-]{1,100}@[\w.-]+\.\w+/gi, value => value.endsWith(".") ? "." : " ")
    .split(/\n+/).map(line => normalizeOptional(line.replace(/[^\S\t]+/g, " ").trim())).filter(Boolean);
  let columns: ReturnType<typeof tableColumns>;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.includes("\t")) {
      const cells = line.split("\t").map(cell => cell.trim());
      const heading = tableColumns(cells);
      if (heading) {
        columns = heading;
        continue;
      }
      // A collection heading can span provider + fields in social signup rows.
      if (columns && columns.recipient < 0 && columns.fields === 1 && columns.purpose === 0 &&
          cells.length === columns.width + 1 && atRegistration(cells[0]) && /(?:SNS|소셜|간편)\s*(?:계정|가입)/.test(cells[0])) {
        cells.splice(1, 1);
      }
      if (columns && columns.width === cells.length) {
        scanTableRow(line, cells, columns, scan);
        continue;
      }
    }
    columns = undefined;
    scanList(lines, i, scan);
    scanAccountParagraph(line, scan);
    for (const raw of statements(line)) scanStatement(raw, scan);
  }
  const order = ["At signup", "Account details", "Sale", "Sharing", "Other collection", "Listed recipients"];
  const findings = [...results.values()].sort((a, b) => a.priority.localeCompare(b.priority) ||
    order.indexOf(a.action) - order.indexOf(b.action) || b.data.length - a.data.length);
  return { findings, rules, coverage };
}

export function analyzePolicy(text: string): PolicyFinding[] {
  return analyzeDocument(text).findings;
}
