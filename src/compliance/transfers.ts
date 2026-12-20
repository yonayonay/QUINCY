// A transfer and a named protection must be connected locally. Context lasts
// for one adjacent clause, or one value row after an explicit column heading.
const movement = /\b(?:transfer(?:s|red|ring)?|(?:send|store|process)(?:ed|s)?|sent|stored)\b.{0,120}\b(?:outside (?:of )?(?:the |your )?(?:EEA|EU|European|country|United Kingdom)|other countries|third countr(?:y|ies)|internationally|overseas|abroad|from (?:the )?(?:EU|EEA|European Union|United Kingdom|Switzerland)[^.;]{0,70} (?:to|into))\b|(?:국외|해외).{0,20}(?:이전|전송|보관)/i;
const namedTransfer = /\b(?:cross[- ]border|international) (?:data )?transfers?\b|\btransferring (?:personal )?data from (?:the )?(?:European Union|EU|EEA)\b/i;
const guaranteeLabel = /\b(?:guarantees|safeguards|mechanisms|protections) for (?:international|cross[- ]border) (?:data )?transfers?\s*[:：]?\s*$/i;
const mechanism = /\b(?:standard contract(?:ual)? clauses?|SCCs|adequacy decisions?|binding corporate rules|data privacy framework)\b|적정성\s*결정|표준\s*계약\s*조항/i;
const adoption = /\b(?:we|company|controller|organization|service) (?:generally |also |typically )?(?:use|uses|apply|applies|rel(?:y|ies) (?:on|upon)|have adopted|have implemented)\b|\b(?:using|under|subject to|covered by|protected by|based on|(?:the )?(?:[\p{Lu}][\p{L}-]+ ){1,3}relies upon)\b|(?:조항|결정).{0,30}(?:따라|적용|사용|근거)/iu;
const tentative = /\b(?:consider(?:ing)?|might|may|plan(?:ning)? to|intend to|proposed|formerly|previously|not yet|no (?:standard|adequacy|binding)|without)\b|검토|예정/i;
const otherSubject = /\b(?:employees?|job applicants?|staff|their own|workforce|payroll|(?:our |a |the )?(?:business )?(?:partners?|suppliers?|vendors?|providers?) (?:use|relies|rely|participate[sd]?|certif(?:y|ies)|(?:is|are) certified|comply|complies))\b|임직원|직원|채용/i;
const outward = /\btransfers?(?: of (?:your )?(?:personal )?(?:information|data))? (?:originating in|from|to countries outside|outside) (?:the )?(?:Europe|European Economic Area|European Union|EEA|EU|UK|Switzerland)\b/i;
const implementation = /\b(?:we (?:have )?(?:entered into|enter into|implement(?:ed)?|adopt(?:ed)?|rely on)|(?:our |these )?safeguards include (?:implementing|using)|by (?:relying on|implementing)|pursuant to|in accordance with|we are certified under)\b/i;
// A framework membership claim identifies a particular cross-border program.
// A bare mention of its name, a link to it or a planned certification does not.
const certification = /\b(?:comply|complies|participates?|participating|certified|certifies|adheres?)\b.{0,130}\b(?:EU|Swiss|UK)[\s–—-]+US\s+Data Privacy Framework\b/i;

export type TransferContext = "transfer" | "table" | undefined;

export function transferEvidence(text: string, previous: TransferContext) {
  const match = mechanism.exec(text);
  const prefix = text.slice(0, match?.index).trim();
  const label = guaranteeLabel.test(prefix);
  const certified = certification.test(text);
  const transfer = certified || movement.test(text) || namedTransfer.test(text) || outward.test(text) ||
    (previous === "transfer" && /^(?:for|when we engage in) (?:these|such) transfers$/i.test(text));
  const tableValue = previous === "table" && !!match && (prefix === "" || /^[\p{L} -]{1,45}\t/u.test(text));
  const applicable = !tentative.test(text) && !otherSubject.test(text);
  const linked = applicable && !!match && (label || tableValue || certified ||
    ((transfer || previous === "transfer") && (adoption.test(text) || implementation.test(text))));
  const next: TransferContext = applicable && !match && transfer ? (label ? "table" : "transfer") : undefined;
  return { transfer, safeguard: !!match, linked, next };
}
