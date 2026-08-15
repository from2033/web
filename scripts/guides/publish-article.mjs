import { copyFile, mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { validateArticle } from "./validate-article.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const catalogPath = path.join(root, "content/guides/published.json");
const topicsPath = path.join(root, "content/guides/topics.json");
const articlesDir = path.join(root, "content/guides/articles");

async function atomicJson(target, value) {
  const temporary = `${target}.tmp`;
  await writeFile(temporary, `${JSON.stringify(value, null, 2)}\n`, { mode: 0o600 });
  await rename(temporary, target);
}

const input = process.argv[2];
if (!input) throw new Error("用法: node scripts/guides/publish-article.mjs <draft.json>");
const sourcePath = path.resolve(process.cwd(), input);
const article = JSON.parse(await readFile(sourcePath, "utf8"));
const published = JSON.parse(await readFile(catalogPath, "utf8"));
const result = await validateArticle(article, { published });
if (!result.ok) {
  console.error(JSON.stringify(result, null, 2));
  process.exit(1);
}

const nextCatalog = published.filter(item => item.slug !== article.slug);
nextCatalog.push(article);
nextCatalog.sort((left, right) => right.publishedAt.localeCompare(left.publishedAt) || left.slug.localeCompare(right.slug));

const topics = JSON.parse(await readFile(topicsPath, "utf8"));
const topic = topics.find(item => item.slug === article.slug);
if (!topic) throw new Error(`选题队列中不存在 ${article.slug}`);
topic.status = "published";
topic.publishedAt = article.publishedAt;
delete topic.claimedAt;
delete topic.statusReason;
delete topic.statusUpdatedAt;

await mkdir(articlesDir, { recursive: true });
await copyFile(sourcePath, path.join(articlesDir, `${article.slug}.json`));
await atomicJson(catalogPath, nextCatalog);
await atomicJson(topicsPath, topics);
console.log(JSON.stringify({ ok: true, slug: article.slug, score: result.score }, null, 2));
