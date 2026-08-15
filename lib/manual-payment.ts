import { runtimeValue } from "./runtime-env";

export type ManualPaymentPayload = {
  orderId: number;
  tradeNo: string;
  exp: number;
};

const encoder = new TextEncoder();

function secret() {
  const value = runtimeValue("ORDER_ADMIN_SECRET") || runtimeValue("PAYMENT_ALERT_SECRET");
  if (!value) throw new Error("manual_payment_secret_not_configured");
  return value;
}

async function signature(payload: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret()),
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
  for (let index = 0; index < left.length; index++) {
    mismatch |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return mismatch === 0;
}

function encode(payload: ManualPaymentPayload) {
  return btoa(JSON.stringify(payload)).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/g, "");
}

function decode(value: string) {
  const base64 = value.replaceAll("-", "+").replaceAll("_", "/").padEnd(Math.ceil(value.length / 4) * 4, "=");
  return JSON.parse(atob(base64)) as ManualPaymentPayload;
}

export async function createManualPaymentToken(orderId: number, tradeNo: string, ttlMs = 24 * 60 * 60_000) {
  const payload = encode({ orderId, tradeNo, exp: Date.now() + ttlMs });
  return `${payload}.${await signature(payload)}`;
}

export async function verifyManualPaymentToken(token: string): Promise<ManualPaymentPayload | null> {
  const [payload, provided, extra] = token.split(".");
  if (!payload || !provided || extra || !(await sameSignature(provided, await signature(payload)))) return null;
  try {
    const parsed = decode(payload);
    if (!Number.isSafeInteger(parsed.orderId) || parsed.orderId <= 0) return null;
    if (typeof parsed.tradeNo !== "string" || parsed.tradeNo.length < 6 || parsed.tradeNo.length > 100) return null;
    if (!Number.isFinite(parsed.exp) || parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function createManualPaymentReviewUrl(origin: string, orderId: number, tradeNo: string) {
  const token = await createManualPaymentToken(orderId, tradeNo);
  return `${origin.replace(/\/$/g, "")}/admin/confirm-payment?token=${encodeURIComponent(token)}`;
}
