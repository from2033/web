const encoder = new TextEncoder();
function hex(buffer:ArrayBuffer) { return Array.from(new Uint8Array(buffer), (byte) => byte.toString(16).padStart(2,"0")).join(""); }
async function sign(secret:string,payload:string) {
  const key = await crypto.subtle.importKey("raw",encoder.encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
  return hex(await crypto.subtle.sign("HMAC",key,encoder.encode(payload)));
}
function runtime() { return process.env; }
export async function paymentRequest(path:string,init:RequestInit={}) {
  const value=runtime(); const base=value.PAYMENT_CENTER_URL||process.env.PAYMENT_CENTER_URL; const appId=value.PAYMENT_APP_ID||process.env.PAYMENT_APP_ID; const secret=value.PAYMENT_APP_SECRET||process.env.PAYMENT_APP_SECRET;
  if (!base||!appId||!secret) throw new Error("payment_not_configured");
  const body=typeof init.body === "string" ? init.body : ""; const timestamp=String(Date.now()); const nonce=crypto.randomUUID(); const method=(init.method||"GET").toUpperCase();
  const signature=await sign(secret,[timestamp,nonce,method,path,body].join("\n"));
  return fetch(`${base.replace(/\/$/,"")}${path}`,{...init,headers:{"content-type":"application/json","x-app-id":appId,"x-timestamp":timestamp,"x-nonce":nonce,"x-signature":signature,...init.headers},cache:"no-store"});
}
export function paymentConfigured() { const value=runtime(); return Boolean((value.PAYMENT_CENTER_URL||process.env.PAYMENT_CENTER_URL)&&(value.PAYMENT_APP_SECRET||process.env.PAYMENT_APP_SECRET)); }

export async function claimPaymentByTradeNo(input:{
  orderNo:string;
  amountCents:number;
  tradeNo:string;
  paymentIntentId?:string|null;
}) {
  if (input.paymentIntentId) {
    const intentResponse=await paymentRequest(`/v1/payment-intents/${encodeURIComponent(input.orderNo)}/claim`,{
      method:"POST",
      body:JSON.stringify({tradeNo:input.tradeNo}),
    });
    if (intentResponse.ok || intentResponse.status!==410) return intentResponse;
  }
  return paymentRequest("/v1/claims",{
    method:"POST",
    body:JSON.stringify({
      businessOrderId:input.orderNo,
      amountCents:input.amountCents,
      tradeNo:input.tradeNo,
    }),
  });
}
