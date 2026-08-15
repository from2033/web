import http from "node:http";
import crypto from "node:crypto";
import RPCClient from "@alicloud/pop-core";
import { WebSocket, WebSocketServer } from "ws";
import { allowedOrigins, clientIp, originAllowed } from "./guards.mjs";

const port = Number(process.env.ASR_PORT || 3002);
const region = process.env.NLS_REGION || "cn-shanghai";
const appkey = process.env.ALIYUN_NLS_APPKEY || "";
const accessKeyId = process.env.ALIYUN_AK_ID || "";
const accessKeySecret = process.env.ALIYUN_AK_SECRET || "";
const origins = allowedOrigins(process.env.ASR_ALLOWED_ORIGINS || "https://web.5656ai.com");
const maxSessions = Math.max(1, Number(process.env.ASR_MAX_SESSIONS || 20));
const maxSessionsPerIp = Math.max(1, Number(process.env.ASR_MAX_SESSIONS_PER_IP || 2));
const maxSessionMs = Math.max(15_000, Number(process.env.ASR_MAX_SESSION_MS || 120_000));
const maxAudioBytes = Math.max(320_000, Number(process.env.ASR_MAX_AUDIO_BYTES || 5_000_000));

if (!appkey || !accessKeyId || !accessKeySecret) throw new Error("missing_nls_runtime_config");

let cachedToken = null;
const sessionsByIp = new Map();
let activeSessions = 0;

function uuid() {
  return crypto.randomUUID().replaceAll("-", "");
}

async function getNlsToken() {
  const now = Math.floor(Date.now() / 1000);
  if (cachedToken && now < cachedToken.expireAt - 60) return cachedToken.id;
  const client = new RPCClient({
    accessKeyId,
    accessKeySecret,
    endpoint: `http://nls-meta.${region}.aliyuncs.com`,
    apiVersion: "2019-02-28",
  });
  const response = await client.request("CreateToken", {});
  if (!response.Token?.Id) throw new Error("nls_token_unavailable");
  cachedToken = { id: response.Token.Id, expireAt: response.Token.ExpireTime };
  return cachedToken.id;
}

function send(client, payload) {
  if (client.readyState === WebSocket.OPEN) client.send(JSON.stringify(payload));
}

async function bridge(client) {
  const taskId = uuid();
  const token = await getNlsToken();
  const nls = new WebSocket(`wss://nls-gateway-${region}.aliyuncs.com/ws/v1`, {
    headers: { "X-NLS-Token": token },
  });
  const pending = [];
  let pendingBytes = 0;
  let totalBytes = 0;
  let started = false;
  let stopped = false;
  let settled = false;

  const finishWithError = (message) => {
    if (settled) return;
    settled = true;
    clearTimeout(timeout);
    send(client, { type: "error", message });
    try { client.close(); } catch {}
    try { nls.close(); } catch {}
  };

  const timeout = setTimeout(() => {
    finishWithError("单次录音时间较长，请分成两段描述。");
  }, maxSessionMs);

  nls.on("open", () => {
    nls.send(JSON.stringify({
      header: {
        message_id: uuid(),
        task_id: taskId,
        namespace: "SpeechRecognizer",
        name: "StartRecognition",
        appkey,
      },
      payload: {
        format: "pcm",
        sample_rate: 16000,
        enable_intermediate_result: true,
        enable_punctuation_prediction: true,
        enable_inverse_text_normalization: true,
      },
    }));
  });

  nls.on("message", (data, isBinary) => {
    if (isBinary) return;
    let message;
    try { message = JSON.parse(data.toString()); } catch { return; }
    const name = message.header?.name;
    if (name === "RecognitionStarted") {
      started = true;
      for (const chunk of pending) nls.send(chunk);
      pending.length = 0;
      pendingBytes = 0;
      send(client, { type: "ready" });
      if (stopped) {
        nls.send(JSON.stringify({
          header: { message_id: uuid(), task_id: taskId, namespace: "SpeechRecognizer", name: "StopRecognition", appkey },
        }));
      }
    } else if (name === "RecognitionResultChanged") {
      send(client, { type: "partial", text: message.payload?.result || "" });
    } else if (name === "RecognitionCompleted") {
      settled = true;
      clearTimeout(timeout);
      send(client, { type: "final", text: message.payload?.result || "" });
      try { client.close(); } catch {}
      try { nls.close(); } catch {}
    } else if (name === "TaskFailed") {
      finishWithError("语音识别暂时失败，请重试。");
    }
  });

  nls.on("error", () => finishWithError("语音识别服务连接失败，请稍后重试。"));
  nls.on("close", () => {
    clearTimeout(timeout);
    if (!settled) finishWithError("语音识别连接已中断，请重试。");
  });

  client.on("message", (data, isBinary) => {
    if (isBinary) {
      totalBytes += data.length;
      if (totalBytes > maxAudioBytes) return finishWithError("单次录音内容较长，请分成两段描述。");
      if (started && nls.readyState === WebSocket.OPEN) nls.send(data);
      else if (pendingBytes + data.length <= 512_000) {
        pending.push(Buffer.from(data));
        pendingBytes += data.length;
      }
      return;
    }
    let command;
    try { command = JSON.parse(data.toString()); } catch { return; }
    if (command.action !== "stop" || stopped) return;
    stopped = true;
    if (started && nls.readyState === WebSocket.OPEN) {
      nls.send(JSON.stringify({
        header: { message_id: uuid(), task_id: taskId, namespace: "SpeechRecognizer", name: "StopRecognition", appkey },
      }));
    }
  });

  client.on("close", () => {
    clearTimeout(timeout);
    try { nls.close(); } catch {}
  });
  client.on("error", () => {
    clearTimeout(timeout);
    try { nls.close(); } catch {}
  });
}

const server = http.createServer((request, response) => {
  if (request.url === "/health") {
    response.writeHead(200, { "content-type": "application/json" });
    response.end(JSON.stringify({ ok: true, activeSessions }));
    return;
  }
  response.writeHead(404).end();
});

const websocketServer = new WebSocketServer({ noServer: true, maxPayload: 128_000 });
server.on("upgrade", (request, socket, head) => {
  const origin = String(request.headers.origin || "");
  const ip = clientIp(request.headers);
  const ipSessions = sessionsByIp.get(ip) || 0;
  if (request.url !== "/asr" || !originAllowed(origin, origins) || activeSessions >= maxSessions || ipSessions >= maxSessionsPerIp) {
    socket.write("HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n");
    socket.destroy();
    return;
  }
  websocketServer.handleUpgrade(request, socket, head, (client) => {
    activeSessions += 1;
    sessionsByIp.set(ip, ipSessions + 1);
    let released = false;
    const release = () => {
      if (released) return;
      released = true;
      activeSessions = Math.max(0, activeSessions - 1);
      const remaining = Math.max(0, (sessionsByIp.get(ip) || 1) - 1);
      if (remaining) sessionsByIp.set(ip, remaining);
      else sessionsByIp.delete(ip);
    };
    client.once("close", release);
    bridge(client).catch(() => {
      send(client, { type: "error", message: "语音识别服务暂时不可用，请稍后重试。" });
      try { client.close(); } catch {}
    });
  });
});

server.listen(port, "0.0.0.0", () => {
  console.log(`ASR relay listening on ${port}`);
});
