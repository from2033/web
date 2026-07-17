import { env } from "cloudflare:workers";

type AppEnv = { DB: D1Database; UPLOADS: R2Bucket };
export type ServiceTier = "EXPERIENCE" | "DEEPENED" | "ASSESSMENT";
export type OrderStatus = "PENDING" | "CONFIRMING" | "PAID" | "PROCESSING" | "PROPOSAL_READY" | "EXPIRED" | "FAILED";
export type JobStage = "AWAITING_PAYMENT" | "QUEUED" | "UNDERSTANDING" | "PROTOTYPING" | "PLANNING" | "VALIDATING" | "PROPOSAL_READY" | "FAILED";

export type OrderRow = {
  id:number; order_no:string; public_token:string; status:OrderStatus; project_type:string; amount_cents:number; payment_slot:number|null;
  customer_name:string; mobile:string; wechat:string|null; idea:string; features:string|null; reference_sites:string|null; deadline:string|null; trade_no:string|null;
  email:string|null; service_tier:ServiceTier; artifact_key:string|null;
  job_stage:JobStage; worker_id:string|null; lease_hash:string|null; lease_until:string|null; attempts:number; failure_reason:string|null;
  preview_key:string|null; proposal_json:string|null; decision:string|null; created_at:string; expires_at:string; paid_at:string|null; delivered_at:string|null; updated_at:string;
};
export type OrderFileRow = { id:number; order_id:number; object_key:string; original_name:string; content_type:string; size_bytes:number };

export const projectLabels:Record<string,string> = { website:"企业 / 品牌网站", store:"商城 / 交易网站", admin:"管理后台", system:"业务系统", tool:"在线工具", other:"其他想法" };
export const deadlineLabels:Record<string,string> = { unsure:"暂不确定", urgent:"1个月以内", normal:"1–3个月", flexible:"3个月以上" };
export const tierDetails:Record<ServiceTier,{name:string;priceCents:number;deliverable:string}> = {
  EXPERIENCE:{name:"1 元想法体验",priceCents:100,deliverable:"1 个核心页面、源码与开发规划"},
  DEEPENED:{name:"29 元深化原型",priceCents:2900,deliverable:"2–3 个关键页面、源码、说明与 1 次调整"},
  ASSESSMENT:{name:"99 元可行性方案",priceCents:9900,deliverable:"4–6 个关键界面、可运行原型与技术评估"},
};

export function bindings() {
  const value = env as unknown as AppEnv;
  if (!value.DB || !value.UPLOADS) throw new Error("storage_bindings_unavailable");
  return value;
}

let ready:Promise<void>|null = null;
async function addMissingOrderColumns(DB:D1Database){
  const columns=await DB.prepare("PRAGMA table_info(orders)").all<{name:string}>();
  const names=new Set(columns.results.map((column)=>column.name));
  if(!names.has("email"))await DB.prepare("ALTER TABLE orders ADD COLUMN email TEXT").run();
  if(!names.has("service_tier"))await DB.prepare("ALTER TABLE orders ADD COLUMN service_tier TEXT NOT NULL DEFAULT 'EXPERIENCE'").run();
  if(!names.has("artifact_key"))await DB.prepare("ALTER TABLE orders ADD COLUMN artifact_key TEXT").run();
  await DB.prepare("CREATE INDEX IF NOT EXISTS orders_email_created_idx ON orders(email, created_at)").run();
}
export function ensureSchema() {
  if (ready) return ready;
  const { DB } = bindings();
  ready = DB.batch([
    DB.prepare(`CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT, order_no TEXT NOT NULL UNIQUE, public_token TEXT NOT NULL UNIQUE,
      status TEXT NOT NULL DEFAULT 'PENDING', project_type TEXT NOT NULL, amount_cents INTEGER NOT NULL, payment_slot INTEGER UNIQUE,
      customer_name TEXT NOT NULL, mobile TEXT NOT NULL, wechat TEXT, idea TEXT NOT NULL, features TEXT, reference_sites TEXT, deadline TEXT, trade_no TEXT,
      job_stage TEXT NOT NULL DEFAULT 'AWAITING_PAYMENT', worker_id TEXT, lease_hash TEXT, lease_until TEXT, attempts INTEGER NOT NULL DEFAULT 0,
      failure_reason TEXT, preview_key TEXT, artifact_key TEXT, proposal_json TEXT, decision TEXT, email TEXT,
      service_tier TEXT NOT NULL DEFAULT 'EXPERIENCE',
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, expires_at TEXT NOT NULL, paid_at TEXT, delivered_at TEXT, updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`),
    DB.prepare(`CREATE TABLE IF NOT EXISTS order_files (
      id INTEGER PRIMARY KEY AUTOINCREMENT, order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      object_key TEXT NOT NULL UNIQUE, original_name TEXT NOT NULL, content_type TEXT NOT NULL, size_bytes INTEGER NOT NULL,
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`),
    DB.prepare(`CREATE TABLE IF NOT EXISTS order_feedback (
      id INTEGER PRIMARY KEY AUTOINCREMENT, order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      message TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    )`),
    DB.prepare(`CREATE TABLE IF NOT EXISTS email_login_requests (
      email TEXT PRIMARY KEY, last_sent_at TEXT NOT NULL
    )`),
    DB.prepare("CREATE INDEX IF NOT EXISTS orders_status_created_idx ON orders(status, created_at)"),
    DB.prepare("CREATE INDEX IF NOT EXISTS orders_job_stage_created_idx ON orders(job_stage, created_at)"),
    DB.prepare("CREATE INDEX IF NOT EXISTS order_files_order_idx ON order_files(order_id)"),
    DB.prepare("CREATE INDEX IF NOT EXISTS order_feedback_order_idx ON order_feedback(order_id)"),
  ]).then(()=>addMissingOrderColumns(DB)).then(() => undefined).catch((error) => { ready = null; throw error; });
  return ready;
}

export async function expireOrders() {
  await bindings().DB.prepare("UPDATE orders SET status='EXPIRED', payment_slot=NULL, updated_at=CURRENT_TIMESTAMP WHERE status IN ('PENDING','CONFIRMING') AND expires_at<=?")
    .bind(new Date().toISOString()).run();
}

export function publicOrder(order:OrderRow, fileCount=0) {
  let proposal:unknown = null;
  try { proposal = order.proposal_json ? JSON.parse(order.proposal_json) : null; } catch {}
  return {
    orderNo:order.order_no, status:order.status, jobStage:order.job_stage, projectType:projectLabels[order.project_type] || order.project_type,
    amountCents:order.amount_cents, customerName:order.customer_name, idea:order.idea, features:order.features || "", deadline:deadlineLabels[order.deadline || ""] || "暂不确定",
    serviceTier:order.service_tier||"EXPERIENCE",serviceTierName:tierDetails[order.service_tier||"EXPERIENCE"].name,
    createdAt:order.created_at, expiresAt:order.expires_at, paidAt:order.paid_at, fileCount, failureReason:order.status === "FAILED" ? order.failure_reason : null,
    previewUrl:order.status === "PROPOSAL_READY" && order.preview_key ? `/api/orders/${order.public_token}/preview` : null,
    downloadUrl:order.status === "PROPOSAL_READY" && order.preview_key ? `/api/orders/${order.public_token}/download` : null,
    proposal:order.status === "PROPOSAL_READY" ? proposal : null, decision:order.decision,
  };
}
