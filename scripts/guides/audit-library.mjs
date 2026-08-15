import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { validateArticle } from "./validate-article.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const catalogPath = path.join(root, "content/guides/published.json");

const articles = JSON.parse(await readFile(catalogPath, "utf8"));
const failures = [];
for (const article of articles) {
  const result = await validateArticle(article, { published: articles });
  if (!result.ok) failures.push({ slug: article.slug, ...result });
}

console.log(JSON.stringify({ ok: failures.length === 0, articleCount: articles.length, failures }, null, 2));
if (failures.length) process.exitCode = 1;
