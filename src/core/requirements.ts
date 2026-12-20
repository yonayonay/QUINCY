// Replace only wording that expressly permits omitting a field. A possible
// collection or an optional service says nothing about the field itself.
export function normalizeOptional(text: string) {
  return text
    .replace(/\bnot (?:required|mandatory)\b/gi, "optional")
    .replace(/\bonly if you (?:choose|decide) to (?:provide|enter|submit) (?:it|this (?:field|information))\b/gi, "optional")
    .replace(/(?:,?\s*but\s+)?\byou (?:can|may) leave (?:this field|it) (?:blank|empty)\b/gi, " optional")
    .replace(/필수(?:가|는)?\s*(?:아닙니다|아님|아니|아닌)|필수(?:로)?\s*요구하지\s*않/g, "선택 사항")
    .replace(/(?:입력|제공|작성|기재)하지\s*않아도\s*(?:됩|되|괜찮)/g, "선택 사항");
}

export function withoutOptionalPurpose(text: string) {
  return text.replace(/\boptional (?:features?|services?|newsletters?|surveys?|marketing|advertising|promotions?)\b/gi, "");
}

export function requirementMarkers(text: string, context: "form" | "policy") {
  const value = context === "form" ? withoutOptionalPurpose(normalizeOptional(text)) : text;
  const required = /\b(?:required|mandatory|we require|must provide)\b|필수/i.test(value);
  const optional = /\boptional(?:ly)?\b|선택\s*(?:사항|입력|항목|정보|입니다)|[(\[]선택[)\]]/i.test(value) ||
    (context === "policy" && /(?:^|[\s[(])선택(?:$|[\s:\])])/.test(value));
  return { required, optional };
}
