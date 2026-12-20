import { transferEvidence, type TransferContext } from "./transfers.ts";
import { collectWording, type ListContext } from "./wording.ts";

// Keep recognized concepts only. Never retain the notice text, contacts or form values.
const patterns = {
  purpose: /\b(?:we (?:(?:may|will only|only) )?(?:collect|use|process)|(?:data|information|phone numbers?|email addresses) (?:is |are )?(?:used|collected|processed))\b.{0,120}\b(?:to|for)\s+(?:provide|deliver|verify|create|manage|register|maintain|operate|secure|process|protect|prevent|personalize|improve|send|contact|comply|respond|marketing|account|fraud|analytics|authentication)\b|(?:수집|처리|이용)\s*(?:및\s*이용\s*)?목적\s*[:：]\s*\S|(?:가입|본인\s*확인|서비스\s*제공|계정\s*관리|부정\s*이용\s*방지).{0,35}(?:위해|위하여|목적으로).{0,45}(?:수집|처리|이용)/i,
  retention: /\b(?:retain|keep|keeping|store|retained|kept|stored|retention (?:period|of))\b.{0,100}(?:\b(?:\d+|one|two|three|six|twelve)\s+(?:hour|day|week|month|year)s?\b|\buntil (?:you|we|the|your|account|deletion)\b|as long as (?:you|your|we|necessary|needed|required|the (?:feature|account|subscription|service) is (?:enabled|active))|for the (?:duration|life) of)|(?:보유|보관|저장).{0,45}(?:\d+\s*(?:일|개월|년)|탈퇴\s*시|달성\s*시|까지)|(?:\d+\s*(?:일|개월|년)(?:간| 동안)?|(?:탈퇴|목적\s*달성|계약\s*종료)\s*(?:시)?까지).{0,30}(?:보유|보관|저장)/i,
  controller: /\b(?:data controller (?:is|for)|(?:is|as) (?:the |your )?(?:data )?controller\b|controller\s*:\s*\w)|개인정보처리자\s*[:：]\s*\S/i,
  contact: /\b(?:contact (?:us|our|the)|reach (?:us|our)|email us|write to us)\b.{0,100}(?:@|address|email|form|portal|phone|online|privacy officer)|(?:privacy|protection officer|controller).{0,80}@|(?:연락처|문의|담당부서|보호책임자).{0,70}(?:@|\d{2,4}-\d{3,4}|전화|이메일)/i,
  officer: /(?:data protection officer|privacy officer|privacy team|privacy department|\bDPO\b|개인정보\s*보호\s*(?:책임자|담당자|담당부서)|개인정보\s*담당\s*부서)/i,
  basis: /\b(?:legal|lawful) bas(?:is|es)\b.{0,100}\b(?:consent|contract|legitimate interests?|legal obligation|public task|vital interests?)\b|\b(?:rely on|based on|on the basis of) (?:your |our |a |the )?(?:consent|legitimate interests?|performance of (?:a |the )?contract|legal obligation)\b|\b(?:process|processing|collect|use)\b.{0,65}\b(?:with your consent|necessary (?:for the performance of|to perform) (?:a |the )?contract)\b|(?:법적\s*근거|처리\s*근거).{0,70}(?:동의|계약|정당한\s*이익|법적\s*의무)|\b(?:consent|contract|legitimate interests?|legal obligation|public task|vital interests?) (?:is|are) (?:our |the )?(?:lawful|legal) bas(?:is|es)\b/i,
  refusal: /(?:right to|you (?:may|can)) (?:refuse|decline|withhold) (?:your )?consent|동의(?:를)?\s*거부할\s*(?:권리|수\s*있)|동의하지\s*않(?:으셔|아)도\s*(?:됩|되|괜찮)/i,
  consequence: /(?:if you (?:do not|don't|decline|refuse)|failure to provide|without (?:this|these|your))[^.!?]{0,110}(?:unable|cannot|can't|will not|may not|no (?:effect|penalty))|(?:거부|미제공|동의하지).{0,70}(?:불이익|제한|어렵|불가|수 없|영향이 없)/i,
  obligation: /(?:contractual|statutory|legal) requirement|(?:required|necessary) (?:by law|to enter into (?:a |the )?contract)|(?:법적|계약상)\s*(?:의무|요건)/i,
  disposal: /\b(?:securely|permanently|irreversibly) (?:delete|destroy|erase)|(?:destroy|erase|delete|dispos).{0,65}(?:shred|overwrite|secure erasure|unrecoverable)|(?:파기|삭제|폐기).{0,65}(?:복구|재생|분쇄|소각|덮어쓰)|(?:복구|복원|재생).{0,45}(?:삭제|파기)/i,
  withdrawal: /(?:right to|you (?:may|can)) (?:withdraw|revoke) (?:(?:your|that) )?consent|동의(?:를)?\s*철회할\s*(?:권리|수\s*있)|\b(?:your )?consent(?:,? which)? (?:may|can) be (?:withdrawn|revoked)\b|동의(?:를)?\s*철회하거나.{0,50}할\s*수\s*있|동의\s*철회.{0,30}(?:요구|권리)/i,
  complaint: /(?:complain|(?:file|lodge|submit|make) a complaint).{0,85}(?:supervisory authority|data protection (?:authority|regulator|commissioner))|\byou (?:can|may|have the right to) (?:also )?contact (?:a |the |your )?(?:local |competent )?(?:data protection (?:supervisory )?authority|supervisory authority)\b|개인정보\s*침해\s*신고\s*센터|(?:감독기관|감독 기관|개인정보보호위원회).{0,35}(?:신고|민원|이의)/i,
  access: /(?:right to|you (?:may|can)|request) (?:request )?(?:to )?(?:access|know what|a copy of)\b.{0,75}\b(?:data|information|details)\b|개인정보.{0,30}열람.{0,50}(?:요구|요청|권리)/i,
  correction: /(?:right to|you (?:may|can)|request|access,?) (?:request )?(?:to )?(?:correct|rectify|correction|rectification)\b.{0,80}\b(?:data|information|details)\b|개인정보.{0,45}정정.{0,50}(?:요구|요청|권리)/i,
  deletion: /(?:right to|you (?:may|can)|request|(?:correct|rectify),?(?: and| or)?) (?:request )?(?:to )?(?:delet(?:e|ion)|eras(?:e|ure))\b.{0,75}\b(?:data|information|details)\b|개인정보.{0,55}삭제.{0,45}(?:요구|요청|권리)/i,
  exercise: /(?:exercise (?:these|your|those) (?:privacy )?rights|submit (?:a |your )?(?:privacy )?request).{0,90}(?:contact|visit|email|call|form|portal|settings|online|write to)|(?:권리\s*행사|요청|요구).{0,55}(?:이메일|전화|서면|홈페이지|전자우편|설정)/i,
  optOut: /\bdo not sell or share my personal information\b|(?:right to|you (?:can|may)) opt[- ]out of (?:the )?(?:sale|selling|sharing)\b|(?:판매|공유).{0,30}거부할\s*(?:수 있|권리)|\byou (?:may|can) (?:tell|ask|request) us to stop (?:selling|sharing) your personal (?:information|data)\b/i,
  noSaleOrShare: /^(?:we (?:do not|don't|never) (?:sell (?:or|and) share|share (?:or|and) sell)|we neither sell nor share) (?:any |your |consumers['’] )?personal (?:information|data)$|^(?:당사는 |회사는 )?개인정보를 판매하거나 공유하지 않습니다$/i,
  saleOrShare: /\bwe (?:may |do )?(?:sell|share) (?:your |the following |consumers['’] )?personal (?:information|data).{0,75}(?:CCPA|CPRA|California|cross[- ]context)|\b(?:sold or shared|sale or sharing)\s*:\s*yes\b/i,
  updated: /^(?:(?:this |our |the )?(?:privacy )?(?:policy|notice)(?: was| is)?\s*[:–-]?\s*)?(?:last (?:modified|updated|revised)|updated (?:on|as of)|(?:posted|updated)\s*[:：]?\s*(?=(?:[a-z]{3,9} \d|\d)))\b.{0,40}(?:19|20)\d\d\b|\bwe (?:updated|revised|modified) (?:this |our |the )?privacy (?:policy|notice)\b.{0,40}(?:19|20)\d\d\b|^(?:개인정보\s*처리방침\s*)?(?:(?:변경\s*)?공고일(?:자)?|개정일|최종\s*(?:수정|변경)).{0,40}(?:19|20)\d\d/i,
};

export type Signal = keyof typeof patterns | "transfer" | "safeguard" | "protectedTransfer" | "categories" | "recipients" | "sharing" | "examples" | "policy";
const entries = Object.entries(patterns) as [keyof typeof patterns, RegExp][];
const retentionSubject = /\b(?:data|information|it|them|records?|details|identifiers?|emails?|addresses?|phone|cookies?|logs?|account|profile|messages?|photos?)\b|^retention period|개인\s*정보|회원\s*정보|이메일|전화번호|기록|계정|^(?:보유|보관|저장)\s*기간/i;

function denied(text: string) {
  // A country lacking adequacy can still be an affirmative transfer
  // destination. Keep any independent denial of a transfer or safeguard.
  const assertion = text.replace(/\b(?:has|have) not (?:been )?recognized as (?:having )?(?:an )?adequate\b/gi, "")
    .replace(/\bnot outweighed by\b/gi, "")
    .replace(/\b(?:cannot|can['’]t) be (?:recovered|restored|reversed)\b/gi, "");
  const korean = assertion.replace(/(?:복구|복원|재생)할\s*수\s*없/g, "")
    .replace(/(?:복구|복원|재생)되지\s*않도록/g, "")
    .replace(/동의하지\s*않(?:으셔|아)도\s*(?:됩|되|괜찮)/g, "");
  return /\b(?:not(?! only\b)|never|cannot|can['’]t|don['’]t|doesn['’]t|no (?:right|ability|option)|without (?:a |the )?right)\b/i.test(assertion) ||
    /(?:하지\s*않|되지\s*않|할\s*수\s*없|권리[가는]?\s*없|[이가]\s*아닙니다)/.test(korean);
}

function collectExplicitDisclosures(text: string, matches: Set<Signal>) {
  if (/동의(?:를)?\s*(?:기반|근거)으로.{0,35}(?:수집|처리|이용)|개인정보\s*보호법\s*제\s*\d+조.{0,35}에\s*따라.{0,60}계약/.test(text) ||
      /\b(?:we (?:seek|ask for|obtain) your consent in advance|(?:process|use) (?:your )?personal (?:data|information).{0,140}with your consent)\b/i.test(text)) {
    matches.add("basis");
  }
  if (/\b(?:your )?(?:data|information|communication|messages?) (?:may be|is|are) accessible to .{0,95}(?:providers|vendors|partners)\b/i.test(text) ||
      /\bthird[- ]party providers send a verification code to your phone number\b/i.test(text)) {
    matches.add("recipients");
  }
  const controls = /\byou (?:can|may) (?:directly )?access, (?:edit|correct|rectify|amend), (?:download, )?(?:and )?delete\b.{0,55}personal (?:data|information)\b/i.exec(text);
  if (controls) {
    matches.add("access");
    matches.add("correction");
    matches.add("deletion");
    const route = text.slice(controls.index + controls[0].length);
    if (/^ (?:by|via|through|in) .{0,90}\baccount settings\b/i.test(route)) matches.add("exercise");
  }
  if (/\b(?:request a copy of your data|submit a data access request|request that your personal data be deleted).{0,90}\b(?:settings|clicking here|request form)\b/i.test(text) ||
      /\b(?:through|via) your account (?:interface|settings).{0,80}\b(?:access|edit|delete)\b.{0,60}\b(?:data|information)\b/i.test(text) ||
      /\bmanage your personal information in .{0,35}settings\b/i.test(text)) matches.add("exercise");
}

// Process each independent assertion in its own scope. Only fixed signal
// names and the adjacent transfer flag survive this pass.
interface Context { transfer?: TransferContext; list?: ListContext }

function inspectClause(text: string, matches: Set<Signal>, previous: Context): Context | undefined {
  // The condition may describe a failed support request or a consent basis.
  // Evaluate the user's stated right independently, including any denial.
  text = text.replace(/^(?:if|where|when) [^,]{1,180}, (?=you (?:have the right to|can|may)\b)/i, "");
  if (!text || /^(?:how|what|why|where|do we|can I|when (?:do|does|will|can|is|are))\b/i.test(text)) return undefined;
  if (patterns.noSaleOrShare.test(text)) matches.add("noSaleOrShare");
  if (patterns.consequence.test(text)) matches.add("consequence");
  if (denied(text)) {
    if (/^do not sell or share my personal information$/i.test(text)) matches.add("optOut");
    return undefined;
  }

  collectExplicitDisclosures(text, matches);
  const transfer = transferEvidence(text, previous.transfer);
  if (transfer.transfer) matches.add("transfer");
  if (transfer.safeguard) matches.add("safeguard");
  if (transfer.linked) matches.add("protectedTransfer");
  for (const [key, pattern] of entries) {
    if (!pattern.test(text)) continue;
    if (key === "retention" && !retentionSubject.test(text)) continue;
    matches.add(key);
  }
  return { transfer: transfer.next, list: collectWording(text, matches, previous.list) };
}

export function collectDisclosureSignals(text: string, matches: Set<Signal>) {
  let partial = false;
  let previous: Context = {};
  const normalized = text.replace(/\b(?:U\.S\.|U\.K\.|E\.U\.|E\.E\.A\.|e\.g\.|i\.e\.)/gi, a => a.replaceAll(".", ""))
    .replace(/\b(delete or anonymi[sz]e (?:it|them|your (?:data|information))) or, if this is not possible\b/gi, "$1. If this is not possible")
    .replace(/(personal (?:data|information)),\s+we (?=(?:will )?(?:either )?delete or anonymi[sz]e it\b)/gi, "$1 we ")
    .replace(/(no longer (?:need|require) [^,.\n]{1,80}|retention period ends|upon (?:account )?(?:closure|deletion)),\s+we\b/gi, "$1 we");
  for (const raw of normalized.split(/[.!。！\n;]+|(?<=[?？])|\b(?:but|however|whereas)\b|(?:,|\band)\s+(?=we\b)|(?<=않으며|않고|않지만),?\s+/i)) {
    const clause = raw.replace(/[^\S\t]+/g, " ").trim();
    if (!clause) continue;
    if (clause.length > 1200 || /[?？]$/.test(clause)) {
      if (clause.length > 1200) partial = true;
      previous = {};
      continue;
    }
    previous = inspectClause(clause, matches, previous) ?? {};
  }
  return partial;
}
