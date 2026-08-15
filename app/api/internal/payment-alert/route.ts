import { sendMail } from "@/lib/mail";

type AlertEvent = "login_required" | "collector_error" | "recovered";
type AlertBody = {
  event?: AlertEvent;
  detail?: string;
  at?: string;
  image?: { contentType?: string; base64?: string };
};

const encoder = new TextEncoder();

async function hmac(secret: string, payload: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const value = await crypto.subtle.sign("HMAC", key, encoder.encode(payload));
  return Array.from(new Uint8Array(value), byte => byte.toString(16).padStart(2, "0")).join("");
}

function sameSignature(left: string, right: string) {
  if (left.length !== right.length) return false;
  let mismatch = 0;
  for (let index = 0; index < left.length; index++) mismatch |= left.charCodeAt(index) ^ right.charCodeAt(index);
  return mismatch === 0;
}

const copy: Record<AlertEvent, { subject: string; heading: string; color: string }> = {
  login_required: {
    subject: "【5656AI 支付告警】支付宝需要重新登录",
    heading: "支付宝登录已失效，账单采集暂停",
    color: "#b45309"
  },
  collector_error: {
    subject: "【5656AI 支付告警】账单采集出现异常",
    heading: "支付宝账单采集出现异常",
    color: "#b91c1c"
  },
  recovered: {
    subject: "【5656AI 支付恢复】账单采集已恢复",
    heading: "支付宝账单采集已恢复正常",
    color: "#15803d"
  }
};

export async function POST(request: Request) {
  const secret = process.env.PAYMENT_ALERT_SECRET?.trim();
  const recipient = process.env.PAYMENT_ALERT_RECIPIENT?.trim();
  if (!secret || !recipient) return Response.json({ error: "alert_not_configured" }, { status: 503 });

  const timestamp = request.headers.get("x-alert-timestamp") || "";
  const signature = request.headers.get("x-alert-signature") || "";
  const timestampMs = Number(timestamp);
  if (!Number.isFinite(timestampMs) || Math.abs(Date.now() - timestampMs) > 5 * 60_000) {
    return Response.json({ error: "expired_signature" }, { status: 401 });
  }

  const raw = await request.text();
  const expected = await hmac(secret, `${timestamp}\n${raw}`);
  if (!sameSignature(signature, expected)) {
    return Response.json({ error: "invalid_signature" }, { status: 401 });
  }

  let body: AlertBody;
  try {
    body = JSON.parse(raw) as AlertBody;
  } catch {
    return Response.json({ error: "invalid_json" }, { status: 400 });
  }
  if (!body.event || !copy[body.event]) {
    return Response.json({ error: "invalid_event" }, { status: 400 });
  }

  const message = copy[body.event];
  const eventTime = body.at ? new Date(body.at).toLocaleString("zh-CN", { timeZone: "Asia/Shanghai" }) : "未知";
  const detail = String(body.detail || "").slice(0, 240);
  const imageType = body.image?.contentType;
  const imageBase64 = String(body.image?.base64 || "");
  const hasLoginQr = body.event === "login_required"
    && (imageType === "image/png" || imageType === "image/jpeg")
    && imageBase64.length > 0
    && imageBase64.length <= 700_000
    && /^[A-Za-z0-9+/=]+$/.test(imageBase64);
  const qrCid = "alipay-login-qr";
  const qrCopy = hasLoginQr
    ? `<div style="margin:22px 0;padding:18px;border:1px solid #fde68a;border-radius:12px;background:#fffbeb;text-align:center"><p style="margin:0 0 12px;color:#92400e;font-weight:bold">请尽快使用支付宝扫描下方二维码</p><img src="cid:${qrCid}" alt="支付宝登录二维码" style="display:block;width:260px;max-width:100%;height:auto;margin:0 auto;background:#fff"><p style="margin:12px 0 0;color:#92400e;font-size:12px">二维码有效时间较短；如已过期，请打开远程桌面重新处理。</p></div>`
    : "";
  const sent = await sendMail({
    to: recipient,
    subject: message.subject,
    text: `${message.heading}\n时间：${eventTime}\n服务器：47.103.52.174\n${detail ? `说明：${detail}\n` : ""}${hasLoginQr ? "邮件已附带支付宝登录二维码，请尽快扫码。\n" : ""}请检查支付宝账单采集状态。`,
    html: `<div style="max-width:620px;font:14px/1.8 Arial;color:#334155"><h2 style="color:${message.color}">${message.heading}</h2><p><b>时间：</b>${eventTime}</p><p><b>支付服务器：</b>47.103.52.174</p>${detail ? `<p><b>说明：</b>${detail.replace(/[<>&"]/g, value => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;" })[value] || value)}</p>` : ""}${qrCopy}<p style="color:#64748b">本邮件由香港服务器的 5656AI 事务邮件通道发出。</p></div>`,
    attachments: hasLoginQr ? [{
      filename: imageType === "image/jpeg" ? "alipay-login-qr.jpg" : "alipay-login-qr.png",
      contentType: imageType,
      contentBase64: imageBase64,
      cid: qrCid
    }] : undefined
  });
  return sent ? Response.json({ ok: true }) : Response.json({ error: "mail_failed" }, { status: 502 });
}
