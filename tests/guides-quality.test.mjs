import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { validateArticle } from "../scripts/guides/validate-article.mjs";

test("every published guide passes the production quality gate", async () => {
  const articles = JSON.parse(await readFile(new URL("../content/guides/published.json", import.meta.url), "utf8"));
  assert.ok(articles.length > 0);
  for (const article of articles) {
    const result = await validateArticle(article, { published: articles });
    assert.equal(result.ok, true, `${article.slug}: ${result.errors.join("; ")}`);
    assert.ok(result.score >= 85);
  }
});

test("topic queue contains exactly the public pilot set and pending future topics", async () => {
  const [articles, topics] = await Promise.all([
    readFile(new URL("../content/guides/published.json", import.meta.url), "utf8").then(JSON.parse),
    readFile(new URL("../content/guides/topics.json", import.meta.url), "utf8").then(JSON.parse),
  ]);
  const publishedSlugs = topics.filter(topic => topic.status === "published").map(topic => topic.slug).sort();
  assert.deepEqual(publishedSlugs, articles.map(article => article.slug).sort());
  assert.ok(topics.some(topic => topic.status === "pending"));
});
