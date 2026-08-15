export const REQUIRED_QA_CHECKS = [
  "intent_match",
  "actionable_depth",
  "original_value",
  "factual_integrity",
  "natural_language",
  "internal_link_relevance",
  "conversion_restraint",
];

export const CATEGORIES = ["网站规划", "系统定制", "工时与报价", "外包与交付", "方案选型"];
export const INTENTS = ["informational", "comparison", "commercial-investigation", "implementation"];

export function chineseLength(value = "") {
  return [...String(value).trim()].length;
}

export function articlePlainText(article) {
  return [
    article.title,
    article.description,
    article.directAnswer,
    ...(article.takeaways || []),
    ...(article.sections || []).flatMap(section => [
      section.title,
      ...(section.paragraphs || []),
      ...(section.points || []),
    ]),
    ...(article.faq || []).flatMap(item => [item.question, item.answer]),
  ].filter(Boolean).join("\n");
}

function ngrams(value, size = 3) {
  const normalized = String(value).replace(/[\s，。！？、；：“”‘’（）《》【】\-—]/g, "");
  const result = new Set();
  for (let index = 0; index <= normalized.length - size; index += 1) {
    result.add(normalized.slice(index, index + size));
  }
  return result;
}

export function textSimilarity(left, right) {
  const a = ngrams(left);
  const b = ngrams(right);
  if (!a.size || !b.size) return 0;
  let intersection = 0;
  for (const token of a) if (b.has(token)) intersection += 1;
  return intersection / (a.size + b.size - intersection);
}
