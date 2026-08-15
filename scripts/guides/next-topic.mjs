import { readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const topicsPath = path.join(root, "content/guides/topics.json");
const topics = JSON.parse(await readFile(topicsPath, "utf8"));
const topic = topics.find(item => item.status === "pending");

if (!topic) {
  console.log("NO_TOPIC");
  process.exit(0);
}

if (process.argv.includes("--claim")) {
  topic.status = "claimed";
  topic.claimedAt = new Date().toISOString();
  const temporary = `${topicsPath}.tmp`;
  await writeFile(temporary, `${JSON.stringify(topics, null, 2)}\n`, { mode: 0o600 });
  await rename(temporary, topicsPath);
}

console.log(JSON.stringify(topic, null, 2));
