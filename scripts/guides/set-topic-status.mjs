import { readFile, rename, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const allowed = new Set(["pending", "claimed", "published", "rejected", "needs_review"]);
const [slug, status, reason = ""] = process.argv.slice(2);
if (!slug || !allowed.has(status)) {
  throw new Error("用法: node scripts/guides/set-topic-status.mjs <slug> <pending|claimed|published|rejected|needs_review> [reason]");
}

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const topicsPath = path.join(root, "content/guides/topics.json");
const publishedPath = path.join(root, "content/guides/published.json");
const articlePath = path.join(root, "content/guides/articles", `${slug}.json`);
const topics = JSON.parse(await readFile(topicsPath, "utf8"));
const topic = topics.find(item => item.slug === slug);
if (!topic) throw new Error(`选题不存在：${slug}`);

async function atomicJson(target, value) {
  const temporary = `${target}.tmp`;
  await writeFile(temporary, `${JSON.stringify(value, null, 2)}\n`, { mode: 0o600 });
  await rename(temporary, target);
}

topic.status = status;
topic.statusReason = reason.slice(0, 300);
topic.statusUpdatedAt = new Date().toISOString();
if (status !== "claimed") delete topic.claimedAt;

let removedFromPublished = false;
if (status === "needs_review" || status === "rejected") {
  delete topic.publishedAt;
  const published = JSON.parse(await readFile(publishedPath, "utf8"));
  const nextPublished = published.filter(item => item.slug !== slug);
  removedFromPublished = nextPublished.length !== published.length;
  if (removedFromPublished) await atomicJson(publishedPath, nextPublished);
  await unlink(articlePath).catch(error => {
    if (error.code !== "ENOENT") throw error;
  });
}

await atomicJson(topicsPath, topics);
console.log(JSON.stringify({ ok: true, slug, status, removedFromPublished }));
