import type { Signal } from "./signals.ts";

// Preserve short, explicit list contexts across the line breaks produced by
// HTML headings and table cells. Unknown items end the list immediately.
type List = "rights" | "basis" | "purpose";
export interface ListContext { kind: List; remaining: number }

const bases = /\b(?:legitimate interests?|performance of (?:a |our |the |your )?contract|contractual necessity|legal obligation|your consent|public task|vital interests?)\b/i;
const actions = /\b(?:administer|operate|provide|manage|maintain|deliver|support|develop|improve|secure|protect|authenticate|personalize|customize|process|prevent|detect|analy[sz]e|fulfil[l]?|respond|communicate|comply|perform|enable|facilitate|send)\b/i;
const data = /\b(?:personal data|personal information|your (?:account|information|data|details)|account (?:data|information)|records?|identifiers?)\b/i;

function rights(text: string, matches: Set<Signal>) {
  if (/\b(?:access|obtain a copy|request a copy|receive a copy)\b/i.test(text)) matches.add("access");
  if (/\b(?:rectif(?:y|ication)|correct(?:ion)?|edit|update|amend)\b/i.test(text)) matches.add("correction");
  if (/\b(?:delet(?:e|ion)|eras(?:e|ure))\b/i.test(text)) matches.add("deletion");
}

function collectRights(text: string, matches: Set<Signal>) {
  const subject = /\b(?:you (?:may|can|have the right to|are entitled to)|your rights (?:include|are)|the right to|you have a right to)\b/i.exec(text);
  if (subject && !/\b(?:we|our staff|our employees) (?:may|can|will)\b/i.test(text)) {
    const action = text.slice(subject.index + subject[0].length).trim();
    const object = /\b(?:(?:your|personal|account|your personal|your account|inaccurate) )?(?:information|data|account|details)\b/i.exec(action);
    if (object && object.index < 175 && !/\b(?:files?|posts?|invoices?|other users?|documents?|access to (?:our|the) service)\b/i.test(action.slice(0, object.index))) {
      rights(action.slice(0, object.index), matches);
      const more = action.slice(object.index + object[0].length).match(/^,? as well as to (?:seek to )?(.{1,65}) (?:this|your) (?:data|information)\b/i);
      if (more) rights(more[1], matches);
    }
  }
  const requestRow = /^(?:access|rectification|erasure|correction|deletion)\trequest (?:that we |us to )?(.{1,45}) (?:to )?your (?:personal )?(?:data|information)\b/i.exec(text);
  if (requestRow) rights(requestRow[1], matches);
  if (/개인정보.{0,45}(?:조회|열람).{0,35}(?:수정|정정).{0,35}삭제.{0,55}(?:할 수 있|요청|요구|권리)/.test(text)) {
    matches.add("access");
    matches.add("correction");
    matches.add("deletion");
  }

  const request = /\b(?:exercise (?:any of )?(?:your|these|the above|such) (?:data protection |privacy )?rights|(?:make|submit) (?:a |your )?(?:privacy |data subject )?requests?|request (?:access|deletion|correction|erasure)|request to (?:access|delete|correct)|regarding your personal data)\b/i;
  const route = /\b(?:e-?mail(?:ing)?|contact(?:ing)? (?:us|our|the)|(?:account|privacy) settings|request (?:form|portal)|access request portal|online form|privacy (?:portal|center)|click (?:on )?here)\b/i;
  if (request.test(text) && route.test(text) && !/\b(?:job|sales|billing|support ticket)\b/i.test(text)) matches.add("exercise");
  if (/\b(?:provided|given) (?:your )?consent,? you (?:are free to|may|can) withdraw it\b/i.test(text) ||
      /\b(?:you (?:can|may)|right to|wish to|like to|entitled to|at any time,? you (?:can|may)) (?:also |always )?(?:withdraw|revoke) (?:(?:your |any |the |previously |given |granted |such |that ){0,4})consent\b|\b(?:withdrawal of consent|withdraw consent) (?:at any time|by )|동의\s*철회\s*[:：]\s*\S/i.test(text)) {
    matches.add("withdrawal");
  }
  if (/\b(?:make|raise|file|lodge|submit) (?:a |your )?(?:privacy )?complaint\b.{0,105}\b(?:data protection|privacy protection|privacy commissioner|regulatory authority|supervisory authorit(?:y|ies)|authority for privacy protection)\b/i.test(text)) {
    matches.add("complaint");
  }
}

function collectLifecycle(text: string, matches: Set<Signal>) {
  const personal = data.test(text) || /\b(?:account|customer|payment|profile|user|emails?|logs?|information|data|identifiers?)\b/i.test(text);
  if (personal && (/\b(?:keep|kept|retain(?:ed)?|stor(?:e|ed)|preserv(?:e|ed))\b.{0,150}\b(?:where we have an ongoing (?:legitimate )?business need|for (?:the |a )?(?:time|period)(?: of time)? (?:necessary|required|needed)|as (?:long|short) as|until (?:it|they|the purpose)|for (?:up to |at least )?\d+ (?:days?|months?|years?))\b/i.test(text) ||
      /\b(?:delet(?:e|ed)|eras(?:e|ed)|remov(?:e|ed)|purge[sd]?)\b.{0,85}\b(?:within|after|no later than) \d+ (?:hours?|days?|years?|months?)\b/i.test(text))) {
    matches.add("retention");
  }
  if (/(?:개인정보|회원정보|보유\s*기간).{0,120}(?:탈퇴\s*(?:시|후)|\d+\s*(?:년|개월|일)(?:간)?(?:\s|$))/.test(text)) matches.add("retention");

  // Do not treat anonymous analytics or a deletion deadline as a disposal method.
  if (personal && (/\b(?:delete|erase|destroy|purge|remove)(?:d)?\b.{0,75}\b(?:permanently|irreversibly|beyond recovery)\b/i.test(text) ||
      /\b(?:delet(?:e|ed|ion)|eras(?:e|ed|ure)|destroy(?:ed)?|remov(?:e|ed|al))\b.{0,65}\b(?:anonymi[sz](?:e|ed|ation)|de-?identif(?:y|ied|ication))\b/i.test(text) ||
      /\b(?:retention period ends|upon (?:account )?(?:closure|deletion)|after (?:account )?(?:closure|deletion)|no longer (?:needed|necessary))\b.{0,80}\b(?:de-?identif(?:y|ied)|anonymi[sz]e[ds]?)\b/i.test(text) ||
      /\b(?:delet(?:ion|ed)|eras(?:ure|ed)|account closure)\b.{0,80}\b(?:cannot|can['’]t) be (?:recovered|restored|reversed)\b/i.test(text))) {
    matches.add("disposal");
  }
}

export function collectWording(text: string, matches: Set<Signal>, previous?: ListContext): ListContext | undefined {
  collectRights(text, matches);
  collectLifecycle(text, matches);
  if (/\b(?:we (?:have|pursue) (?:a |an )?legitimate interest|our legitimate interests? (?:in|include)|(?:we process|processing|use|collection).{0,85}(?:necessary for (?:the )?performance of (?:a |our |the |your )?contract|based (?:on|upon) (?:our |a )?legitimate interests?)|(?:we|us) (?:rely|relying) on (?:one or more of )?the following legal bases)\b/i.test(text) && bases.test(text) ||
      /(?:개인정보\s*보호법.{0,85}(?:정보주체의?\s*동의|계약의?\s*이행)|동의(?:를)?\s*받아.{0,40}(?:개인정보|처리|수집)|개인정보.{0,40}(?:수집|이용).{0,12}동의(?:를|에|서)|정보주체로부터.{0,40}동의받은)/.test(text)) {
    matches.add("basis");
  }
  if (/\b(?:we (?:may )?(?:process|use|collect)|(?:data|information|details) (?:is|are) (?:processed|used|collected))\b.{0,140}\b(?:to (?:administer|develop|analy[sz]e|facilitate|customize|fulfil[l]?|enable|communicate|authenticate)|for (?:the )?purposes? of (?:providing|managing|improving|delivering|processing))\b/i.test(text) ||
      /(?:처리\s*목적|수집\s*목적|이용\s*목적).{0,55}(?:회원\s*(?:관리|가입)|본인\s*확인|민원\s*처리|서비스\s*제공)|(?:민원\s*처리|회원\s*관리)를?\s*목적으로.{0,40}수집/.test(text)) matches.add("purpose");
  if (/\b(?:shared with|disclosed to|share .{0,70} with|disclose .{0,70} to|hosted (?:on |by )?|performed by)\b.{0,75}\b(?:suppliers|contractors|vendors|financial institutions|service providers|third.party providers)\b/i.test(text) ||
      /(?:위탁업무|위탁\s*받는\s*자|수탁업체|수탁기관).{0,80}(?:수탁자|위탁업무|위탁\s*업무|위탁\s*내용|처리업무)/.test(text)) matches.add("recipients");

  if (/\b(?:you (?:may |can |have )?(?:have )?(?:the )?following rights|your (?:data protection |privacy )?rights|rights of (?:the )?data subject)\s*[:：]?$/i.test(text)) return { kind: "rights", remaining: 8 };
  if (/\t(?:lawful|legal) (?:bases|basis|grounds)$/i.test(text) ||
      /\b(?:lawful|legal) (?:bases|basis|grounds)(?: for processing)?(?: include the following)?\s*[:：]$/i.test(text)) return { kind: "basis", remaining: 2 };
  if (/\b(?:we (?:collect|use|process)|personal (?:data|information)).{0,95}for (?:the following purposes|following purposes|purposes including the following)\s*:$/i.test(text)) return { kind: "purpose", remaining: 3 };
  if (!previous || !previous.remaining || text.length > 450) return;
  const item = text.replace(/^[•*\d.)\s-]+/, "");
  if (previous.kind === "rights" && /^(?:right to |to )?(?:request |obtain )?(?:access|correct|amend|update|edit|delete|eras|rectif)/i.test(item) && data.test(item)) rights(item, matches);
  else if (previous.kind === "basis" && bases.test(item)) matches.add("basis");
  else if (previous.kind === "purpose" && /^(?:to |we )/i.test(item) && actions.test(item)) matches.add("purpose");
  else return;
  return { ...previous, remaining: previous.remaining - 1 };
}
