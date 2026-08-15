import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  articlePlainText,
  CATEGORIES,
  chineseLength,
  INTENTS,
  REQUIRED_QA_CHECKS,
  textSimilarity,
} from "./quality-policy.mjs";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const publishedPath = path.join(projectRoot, "content/guides/published.json");

function addRangeError(errors, label, value, minimum, maximum) {
  const length = chineseLength(value);
  if (length < minimum || length > maximum) {
    errors.push(`${label}长度应为 ${minimum}–${maximum}，当前为 ${length}`);
  }
}

function isDate(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(String(value)) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`));
}

export async function validateArticle(article, options = {}) {
  const errors = [];
  const warnings = [];
  const published = options.published || JSON.parse(await readFile(publishedPath, "utf8"));

  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(article.slug || "")) errors.push("slug 必须是小写 ASCII 连字符格式");
  addRangeError(errors, "标题", article.title, 12, 42);
  addRangeError(errors, "描述", article.description, 45, 120);
  addRangeError(errors, "直接回答", article.directAnswer, 80, 220);
  if (!CATEGORIES.includes(article.category)) errors.push("文章分类不在允许列表中");
  if (!INTENTS.includes(article.intent)) errors.push("搜索意图不在允许列表中");
  if (chineseLength(article.primaryQuery) < 4) errors.push("primaryQuery 过短");
  if (!Array.isArray(article.keywords) || article.keywords.length < 3 || article.keywords.length > 6) errors.push("关键词必须为 3–6 个");
  if (!isDate(article.publishedAt) || !isDate(article.updatedAt)) errors.push("发布日期与更新日期必须使用 YYYY-MM-DD");
  if (!Number.isInteger(article.readingMinutes) || article.readingMinutes < 5 || article.readingMinutes > 20) errors.push("阅读时间必须为 5–20 分钟");
  if (!Array.isArray(article.takeaways) || article.takeaways.length < 3 || article.takeaways.length > 5) errors.push("核心结论必须为 3–5 条");
  if (!Array.isArray(article.sections) || article.sections.length < 5 || article.sections.length > 8) errors.push("正文必须包含 5–8 个章节");

  let pointSections = 0;
  for (const [index, section] of (article.sections || []).entries()) {
    if (chineseLength(section.title) < 4) errors.push(`第 ${index + 1} 个章节标题过短`);
    if (!Array.isArray(section.paragraphs) || !section.paragraphs.length) errors.push(`第 ${index + 1} 个章节缺少正文`);
    for (const paragraph of section.paragraphs || []) {
      if (chineseLength(paragraph) < 60) errors.push(`第 ${index + 1} 个章节存在少于 60 字的段落`);
    }
    if (Array.isArray(section.points) && section.points.length >= 3) pointSections += 1;
  }
  if (pointSections < 2) errors.push("至少两个章节需要包含可执行清单");
  if (!Array.isArray(article.faq) || article.faq.length < 3 || article.faq.length > 5) errors.push("FAQ 必须为 3–5 条");
  for (const [index, item] of (article.faq || []).entries()) {
    if (chineseLength(item.question) < 6 || chineseLength(item.answer) < 35) errors.push(`第 ${index + 1} 条 FAQ 不完整`);
  }

  const related = article.relatedSlugs || [];
  if (!Array.isArray(related) || related.length > 3 || related.includes(article.slug)) errors.push("相关文章链接无效");
  const knownSlugs = new Set(published.map(item => item.slug).concat(options.knownDraftSlugs || []));
  for (const slug of related) {
    if (!knownSlugs.has(slug)) warnings.push(`相关文章 ${slug} 尚未发布，将在页面中自动忽略`);
  }

  if (article.qa?.reviewed !== true) errors.push("qa.reviewed 必须在实际审核后设为 true");
  const checks = new Set(article.qa?.checks || []);
  const missingChecks = REQUIRED_QA_CHECKS.filter(check => !checks.has(check));
  if (missingChecks.length) errors.push(`缺少质量检查：${missingChecks.join(", ")}`);
  if (chineseLength(article.qa?.notes) < 20) errors.push("质量审核说明过短");

  const plainText = articlePlainText(article);
  if (chineseLength(plainText) < 1100) errors.push("文章有效内容不足 1100 字");
  const banned = ["保证排名", "保证收录", "百分之百", "全网最低", "行业第一", "绝对不会"];
  for (const phrase of banned) if (plainText.includes(phrase)) errors.push(`包含禁止承诺：${phrase}`);

  for (const keyword of article.keywords || []) {
    const count = plainText.split(keyword).length - 1;
    if (count > 8) errors.push(`关键词“${keyword}”重复过多`);
  }

  for (const existing of published) {
    if (existing.slug === article.slug) continue;
    const similarity = textSimilarity(plainText, articlePlainText(existing));
    if (similarity >= 0.32) errors.push(`与已发布文章 ${existing.slug} 过于相似（${similarity.toFixed(2)}）`);
    else if (similarity >= 0.24) warnings.push(`与 ${existing.slug} 有一定相似度（${similarity.toFixed(2)}）`);
  }

  const score = Math.max(0, 100 - errors.length * 12 - warnings.length * 3);
  if (score < 85 && !errors.length) errors.push(`质量评分 ${score}，低于发布线 85`);
  return { ok: errors.length === 0 && score >= 85, score, errors, warnings };
}

async function main() {
  const input = process.argv[2];
  if (!input) throw new Error("用法: node scripts/guides/validate-article.mjs <article.json>");
  const article = JSON.parse(await readFile(path.resolve(process.cwd(), input), "utf8"));
  const result = await validateArticle(article);
  console.log(JSON.stringify({ slug: article.slug, ...result }, null, 2));
  if (!result.ok) process.exitCode = 1;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(error => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
