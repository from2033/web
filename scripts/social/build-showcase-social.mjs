import { createHash, randomUUID } from "node:crypto";
import { chmod, mkdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { dirname, relative, resolve } from "node:path";
import { spawn } from "node:child_process";
import { parseArgs } from "node:util";
import ffmpegPath from "ffmpeg-static";
import ffprobeStatic from "ffprobe-static";
import sharp from "sharp";

const root = resolve(import.meta.dirname, "../..");
const catalogPath = resolve(root, "showcases/social-catalog.json");
const defaultStatePath = resolve(homedir(), ".codex/state/web-social-production.json");
const defaultOutputRoot = resolve(homedir(), "Downloads/5656ai-web-social");

const { values } = parseArgs({
  options: {
    slug: { type: "string" },
    date: { type: "string" },
    state: { type: "string" },
    output: { type: "string" },
    force: { type: "boolean", default: false },
  },
  strict: true,
});

const date = values.date || beijingDate();
if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error("--date 必须是 YYYY-MM-DD");
const statePath = resolve(values.state || defaultStatePath);
const outputRoot = resolve(values.output || defaultOutputRoot);
const catalog = JSON.parse(await readFile(catalogPath, "utf8"));
const state = await readState();
const selected = selectShowcase();
const finalDir = resolve(outputRoot, date, selected.slug);
const tempDir = resolve(outputRoot, date, `.${selected.slug}-${randomUUID()}.tmp`);
assertWithin(outputRoot, finalDir);
assertWithin(outputRoot, tempDir);

const previousManifest = await readJson(resolve(finalDir, "manifest.json"));
if (previousManifest?.status === "ready_for_manual_review" && !values.force) {
  console.log(JSON.stringify({ ok: true, status: "already_generated", slug: selected.slug, outputDir: finalDir }));
  process.exit(0);
}

await mkdir(dirname(tempDir), { recursive: true, mode: 0o700 });
await mkdir(tempDir, { recursive: false, mode: 0o700 });

try {
  const douyinDir = resolve(tempDir, "douyin");
  const xhsDir = resolve(tempDir, "xiaohongshu");
  const framesDir = resolve(douyinDir, "frames");
  await Promise.all([
    mkdir(framesDir, { recursive: true, mode: 0o700 }),
    mkdir(xhsDir, { recursive: true, mode: 0o700 }),
  ]);

  const sourceImage = resolve(root, selected.image);
  await stat(sourceImage);
  const douyinUrl = socialUrl(selected.slug, "douyin");
  const xhsUrl = socialUrl(selected.slug, "xiaohongshu");
  const cards = cardSpecs(selected);
  const douyinFrames = [];
  const xhsImages = [];

  for (let index = 0; index < cards.length; index += 1) {
    const number = String(index + 1).padStart(2, "0");
    const douyinFrame = resolve(framesDir, `${number}.png`);
    const xhsImage = resolve(xhsDir, `${number}.jpg`);
    await renderCard({ item: selected, spec: cards[index], sourceImage, output: douyinFrame, width: 1080, height: 1920, platform: "抖音" });
    await renderCard({ item: selected, spec: cards[index], sourceImage, output: xhsImage, width: 1080, height: 1440, platform: "小红书" });
    douyinFrames.push(douyinFrame);
    xhsImages.push(xhsImage);
  }

  const concatPath = resolve(framesDir, "frames.txt");
  const concatLines = douyinFrames.flatMap((file) => [`file '${file.replaceAll("'", "'\\''")}'`, "duration 2.6"]);
  concatLines.push(`file '${douyinFrames.at(-1).replaceAll("'", "'\\''")}'`);
  await writeFile(concatPath, `${concatLines.join("\n")}\n`, { mode: 0o600 });

  const videoPath = resolve(douyinDir, "video.mp4");
  await run(ffmpegPath, [
    "-hide_banner", "-loglevel", "error", "-y",
    "-f", "concat", "-safe", "0", "-i", concatPath,
    "-vf", "fps=30,format=yuv420p",
    "-c:v", "libx264", "-profile:v", "high", "-preset", "medium", "-crf", "20",
    "-movflags", "+faststart", "-an", videoPath,
  ]);
  const probe = JSON.parse(await run(ffprobeStatic.path, [
    "-v", "error", "-show_streams", "-show_format", "-of", "json", videoPath,
  ]));
  const videoStream = probe.streams?.find((stream) => stream.codec_type === "video");
  const audioStreams = probe.streams?.filter((stream) => stream.codec_type === "audio") || [];
  const duration = Number(probe.format?.duration);
  const validation = {
    width: videoStream?.width,
    height: videoStream?.height,
    codec: videoStream?.codec_name,
    profile: videoStream?.profile,
    pixelFormat: videoStream?.pix_fmt,
    frameRate: videoStream?.avg_frame_rate,
    durationSeconds: Number(duration.toFixed(2)),
    audioStreamCount: audioStreams.length,
    passed:
      videoStream?.width === 1080 &&
      videoStream?.height === 1920 &&
      videoStream?.codec_name === "h264" &&
      videoStream?.pix_fmt === "yuv420p" &&
      audioStreams.length === 0 &&
      duration >= 12 &&
      duration <= 20,
  };
  if (!validation.passed) throw new Error(`VIDEO_VALIDATION_FAILED ${JSON.stringify(validation)}`);

  const videoSha256 = await sha256(videoPath);
  const douyinCopy = [
    selected.douyinTitle,
    "",
    selected.douyinDescription.replace("{url}", douyinUrl),
    "",
    `#网站设计 #管理系统 #企业数字化 #${selected.category}`,
    "",
    "发布提示：未合成音乐，请在手机端人工选择平台推荐音乐。",
  ].join("\n");
  const xhsCopy = [
    selected.xiaohongshuTitle,
    "",
    selected.xiaohongshuBody.replace("{url}", xhsUrl),
    "",
    `#网站设计 #管理系统 #企业数字化 #${selected.category}`,
  ].join("\n");
  await Promise.all([
    writeFile(resolve(douyinDir, "copy.txt"), douyinCopy, { mode: 0o600 }),
    writeFile(resolve(xhsDir, "copy.txt"), xhsCopy, { mode: 0o600 }),
  ]);

  const common = {
    date,
    slug: selected.slug,
    title: selected.title,
    category: selected.category,
    source: {
      type: "public_fictional_showcase",
      image: selected.image,
      caseUrl: `https://web.5656ai.com/cases/${selected.slug}`,
    },
    disclosure: "演示案例，品牌与数据均为虚构内容，不代表真实客户或经营结果",
    status: "ready_for_manual_review",
    publishStatus: "pending_manual_publish",
  };
  const douyinManifest = {
    ...common,
    platform: "douyin",
    url: douyinUrl,
    video: { path: "video.mp4", sha256: videoSha256, validation },
    copy: {
      title: selected.douyinTitle,
      description: selected.douyinDescription.replace("{url}", douyinUrl),
      topics: ["网站设计", "管理系统", "企业数字化", selected.category],
    },
    audio: "none",
  };
  const xhsManifest = {
    ...common,
    platform: "xiaohongshu",
    url: xhsUrl,
    images: xhsImages.map((file) => ({ path: file.slice(xhsDir.length + 1), width: 1080, height: 1440 })),
    copy: {
      title: selected.xiaohongshuTitle,
      body: selected.xiaohongshuBody.replace("{url}", xhsUrl),
      topics: ["网站设计", "管理系统", "企业数字化", selected.category],
    },
  };
  const manifest = {
    ...common,
    generatedAt: new Date().toISOString(),
    outputs: { douyin: "douyin/manifest.json", xiaohongshu: "xiaohongshu/manifest.json" },
  };
  await Promise.all([
    writeJson(resolve(douyinDir, "manifest.json"), douyinManifest),
    writeJson(resolve(xhsDir, "manifest.json"), xhsManifest),
    writeJson(resolve(tempDir, "manifest.json"), manifest),
  ]);

  if (values.force) {
    const backupDir = `${finalDir}.replace-${randomUUID()}`;
    assertWithin(outputRoot, backupDir);
    let replaced = false;
    try {
      await rename(finalDir, backupDir);
      replaced = true;
    } catch (error) {
      if (error?.code !== "ENOENT") throw error;
    }
    try {
      await rename(tempDir, finalDir);
    } catch (error) {
      if (replaced) await rename(backupDir, finalDir);
      throw error;
    }
    if (replaced) await rm(backupDir, { recursive: true, force: true });
  } else {
    await rename(tempDir, finalDir);
  }
  state.runs[date] = { slug: selected.slug, outputDir: finalDir, generatedAt: manifest.generatedAt, status: manifest.status };
  state.items[selected.slug] = { lastGeneratedDate: date, outputDir: finalDir, status: manifest.status };
  await writeState(state);
  console.log(JSON.stringify({ ok: true, status: manifest.status, slug: selected.slug, outputDir: finalDir, video: validation }));
} catch (error) {
  await rm(tempDir, { recursive: true, force: true });
  throw error;
}

function beijingDate() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function selectShowcase() {
  if (values.slug) {
    const match = catalog.find((item) => item.slug === values.slug);
    if (!match) throw new Error(`UNKNOWN_SHOWCASE ${values.slug}`);
    return match;
  }
  const existing = state.runs[date];
  if (existing) {
    const match = catalog.find((item) => item.slug === existing.slug);
    if (match) return match;
  }
  const match = catalog.find((item) => !state.items[item.slug]);
  if (!match) throw new Error("NO_UNIQUE_SHOWCASE：当前公开案例均已生成过社媒素材");
  return match;
}

function socialUrl(slug, source) {
  const query = new URLSearchParams({
    utm_source: source,
    utm_medium: "social",
    utm_campaign: slug,
  });
  return `https://web.5656ai.com/cases/${slug}?${query}`;
}

function cardSpecs(item) {
  return [
    { kicker: item.category, title: item.hook, body: item.summary, points: item.highlights },
    { kicker: "真实业务问题", title: "老板真正遇到的问题", body: item.pain, points: [] },
    { kicker: "流程设计", title: "把业务拆成三个清楚步骤", body: "第一版不追求功能堆叠，先让关键动作形成完整闭环。", points: item.steps },
    { kicker: "页面演示", title: "核心页面不只要好看", body: "信息、状态、责任人与下一步操作需要同时清楚。", points: item.highlights },
    { kicker: "适用场景", title: "这类方案更适合谁", body: "先用演示原型验证方向，再确认正式开发范围。", points: item.audience },
    { kicker: "5656AI 网站与系统定制", title: "先把想法做成看得见的页面", body: "完整演示与需求入口：web.5656ai.com", points: ["演示案例", "非真实客户", "待人工审核"] },
  ];
}

async function renderCard({ item, spec, sourceImage, output, width, height, platform }) {
  const ratio = height / 1920;
  const margin = 72;
  const imageX = margin;
  const imageY = Math.round((platform === "抖音" ? 690 : 500));
  const imageWidth = width - margin * 2;
  const imageHeight = platform === "抖音" ? 690 : 560;
  const titleSize = platform === "抖音" ? 72 : 62;
  const titleLines = wrap(spec.title, platform === "抖音" ? 13 : 15, 3);
  const bodyLines = wrap(spec.body, platform === "抖音" ? 24 : 27, 4);
  const screenshot = await sharp(sourceImage)
    .resize(imageWidth, imageHeight, { fit: "cover", position: "top" })
    .jpeg({ quality: 88 })
    .toBuffer();
  const pointY = imageY + imageHeight + (platform === "抖音" ? 56 : 42);
  const pointWidth = Math.floor((imageWidth - 24) / 3);
  const points = spec.points.slice(0, 3).map((point, index) => {
    const x = imageX + index * (pointWidth + 12);
    const lines = wrap(point, platform === "抖音" ? 9 : 10, 2);
    return `<rect x="${x}" y="${pointY}" width="${pointWidth}" height="${platform === "抖音" ? 142 : 112}" rx="20" fill="#ffffff" stroke="#dbe3ee"/>
      <text x="${x + 22}" y="${pointY + 40}" font-size="${platform === "抖音" ? 22 : 19}" font-weight="800" fill="${item.accent}">0${index + 1}</text>
      ${textLines(lines, x + 22, pointY + (platform === "抖音" ? 78 : 68), platform === "抖音" ? 27 : 23, platform === "抖音" ? 36 : 31, "#172033", 750)}`;
  }).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
    <rect width="100%" height="100%" fill="#f5f7fb"/>
    <rect x="0" y="0" width="100%" height="${platform === "抖音" ? 22 : 16}" fill="${item.accent}"/>
    <text x="${margin}" y="${platform === "抖音" ? 105 : 78}" font-family="Arial,sans-serif" font-size="${platform === "抖音" ? 27 : 23}" font-weight="900" fill="#111827">5656<tspan fill="${item.accent}">AI</tspan></text>
    <rect x="${margin}" y="${platform === "抖音" ? 156 : 120}" width="${Math.min(430, spec.kicker.length * 32 + 66)}" height="${platform === "抖音" ? 52 : 44}" rx="22" fill="${item.accentSoft}"/>
    <text x="${margin + 22}" y="${platform === "抖音" ? 191 : 150}" font-family="PingFang SC,Microsoft YaHei,sans-serif" font-size="${platform === "抖音" ? 24 : 20}" font-weight="800" fill="${item.accent}">${escapeXml(spec.kicker)}</text>
    ${textLines(titleLines, margin, platform === "抖音" ? 285 : 220, titleSize, Math.round(titleSize * 1.2), "#101828", 900)}
    ${textLines(bodyLines, margin, platform === "抖音" ? 535 : 395, platform === "抖音" ? 32 : 27, platform === "抖音" ? 49 : 41, "#526072", 500)}
    <rect x="${imageX - 10}" y="${imageY - 10}" width="${imageWidth + 20}" height="${imageHeight + 20}" rx="28" fill="#ffffff" stroke="#d7deea"/>
    ${points}
    <text x="${margin}" y="${height - (platform === "抖音" ? 110 : 76)}" font-family="PingFang SC,Microsoft YaHei,sans-serif" font-size="${platform === "抖音" ? 23 : 19}" font-weight="700" fill="#667085">演示案例 · 品牌与数据均为虚构内容</text>
    <text x="${width - margin}" y="${height - (platform === "抖音" ? 110 : 76)}" text-anchor="end" font-family="Arial,sans-serif" font-size="${platform === "抖音" ? 21 : 18}" font-weight="800" fill="${item.accent}">${platform}</text>
  </svg>`;
  await sharp(Buffer.from(svg))
    .composite([{ input: screenshot, left: imageX, top: imageY }])
    [output.endsWith(".jpg") ? "jpeg" : "png"](output.endsWith(".jpg") ? { quality: 91 } : {})
    .toFile(output);
}

function wrap(text, limit, maxLines) {
  const clean = String(text).replace(/\s+/g, " ").trim();
  const lines = [];
  let current = "";
  for (const char of clean) {
    current += char;
    if ([...current].length >= limit || /[。！？；：，、 ]/.test(char) && [...current].length >= limit - 4) {
      lines.push(current.trim());
      current = "";
      if (lines.length === maxLines) break;
    }
  }
  if (current && lines.length < maxLines) lines.push(current.trim());
  if ([...clean].length > lines.join("").length && lines.length) lines[lines.length - 1] = `${lines.at(-1).replace(/[。！？；：，、 ]+$/u, "")}…`;
  return lines;
}

function textLines(lines, x, y, size, lineHeight, color, weight) {
  return `<text x="${x}" y="${y}" font-family="PingFang SC,Microsoft YaHei,sans-serif" font-size="${size}" font-weight="${weight}" fill="${color}">${lines.map((line, index) => `<tspan x="${x}" dy="${index ? lineHeight : 0}">${escapeXml(line)}</tspan>`).join("")}</text>`;
}

function escapeXml(value) {
  return String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}

function assertWithin(parent, child) {
  const rel = relative(parent, child);
  if (!rel || rel.startsWith("..") || rel.startsWith("/")) throw new Error(`UNSAFE_PATH ${child}`);
}

async function readState() {
  const value = await readJson(statePath);
  return value && value.version === 1 ? value : { version: 1, runs: {}, items: {} };
}

async function writeState(value) {
  await mkdir(dirname(statePath), { recursive: true, mode: 0o700 });
  const temp = `${statePath}.${randomUUID()}.tmp`;
  await writeFile(temp, `${JSON.stringify(value, null, 2)}\n`, { mode: 0o600 });
  await chmod(temp, 0o600);
  await rename(temp, statePath);
}

async function readJson(path) {
  try {
    return JSON.parse(await readFile(path, "utf8"));
  } catch (error) {
    if (error?.code === "ENOENT") return null;
    throw error;
  }
}

async function writeJson(path, value) {
  await writeFile(path, `${JSON.stringify(value, null, 2)}\n`, { mode: 0o600 });
}

async function sha256(path) {
  return createHash("sha256").update(await readFile(path)).digest("hex");
}

function run(command, args) {
  if (!command) throw new Error("REQUIRED_BINARY_MISSING");
  return new Promise((resolvePromise, reject) => {
    const child = spawn(command, args, { stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => { stdout += chunk; });
    child.stderr.on("data", (chunk) => { stderr = `${stderr}${chunk}`.slice(-6000); });
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) resolvePromise(stdout);
      else reject(new Error(`COMMAND_FAILED ${code}: ${stderr.trim()}`));
    });
  });
}
