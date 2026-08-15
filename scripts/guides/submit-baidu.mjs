import { execFileSync } from "node:child_process";

function loadToken() {
  const environmentToken = process.env.BAIDU_SEARCH_TOKEN?.trim();
  if (environmentToken) return environmentToken;
  if (process.platform !== "darwin") return "";
  try {
    return execFileSync("security", [
      "find-generic-password",
      "-a", "web.5656ai.com",
      "-s", "web-5656ai-baidu-search",
      "-w",
    ], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return "";
  }
}

const token = loadToken();
if (process.argv.includes("--check-config")) {
  console.log(JSON.stringify({ configured: Boolean(token) }));
  process.exit(0);
}
const urls = process.argv.slice(2).filter(value => /^https:\/\/web\.5656ai\.com\/guides\/[a-z0-9-]+$/.test(value));

if (!token) {
  console.log(JSON.stringify({ configured: false, submitted: false, reason: "BAIDU_SEARCH_TOKEN 未配置" }));
  process.exit(0);
}
if (!urls.length) throw new Error("请提供至少一个已上线的文章 URL");

const response = await fetch(`http://data.zz.baidu.com/urls?site=${encodeURIComponent("web.5656ai.com")}&token=${encodeURIComponent(token)}`, {
  method: "POST",
  headers: { "content-type": "text/plain" },
  body: [...new Set(urls)].join("\n"),
});
const body = await response.text();
console.log(JSON.stringify({ configured: true, submitted: response.ok, status: response.status, response: body }));
if (!response.ok) process.exitCode = 1;
