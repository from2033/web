import { getDatabase } from "./database";
import { getObjectStorage } from "./object-storage";
export type ServiceTier = "TASTER" | "STANDARD" | "EXPERIENCE" | "DEEPENED" | "ASSESSMENT";
export type OrderStatus = "PENDING" | "CONFIRMING" | "PAID" | "PROCESSING" | "PROPOSAL_READY" | "EXPIRED" | "FAILED";
export type JobStage = "AWAITING_PAYMENT" | "QUEUED" | "UNDERSTANDING" | "PROTOTYPING" | "PLANNING" | "VALIDATING" | "PROPOSAL_READY" | "FAILED";

export type OrderRow = {
  id:number; parent_order_id:number|null; is_showcase:number; showcase_published:number; showcase_slug:string|null; showcase_title:string|null; showcase_category:string|null; showcase_summary:string|null; showcase_priority:number; order_no:string; public_token:string; status:OrderStatus; project_type:string; amount_cents:number; payment_slot:number|null; payment_intent_id:string|null; idempotency_key:string|null;
  customer_name:string; mobile:string; wechat:string|null; idea:string; features:string|null; reference_sites:string|null; deadline:string|null; trade_no:string|null;
  manual_trade_no:string|null; payment_diagnostic_status:"NONE"|"WAITING"|"CHECKING"|"RETRYING"|"RECOVERED"|"NEEDS_ADMIN"; payment_diagnostic_message:string|null; payment_diagnostic_updated_at:string|null;
  email:string|null; service_tier:ServiceTier; artifact_key:string|null;
  job_stage:JobStage; worker_id:string|null; lease_hash:string|null; lease_until:string|null; attempts:number; failure_reason:string|null;
  preview_key:string|null; proposal_json:string|null; decision:string|null; contact_mobile:string|null; contact_requested_at:string|null; created_at:string; expires_at:string; paid_at:string|null; delivered_at:string|null; updated_at:string;
};
export type OrderFileRow = { id:number; order_id:number; object_key:string; original_name:string; content_type:string; size_bytes:number };

export const projectLabels:Record<string,string> = { website:"企业 / 品牌网站", store:"商城 / 交易网站", admin:"管理后台", system:"业务系统", tool:"在线工具", other:"其他想法" };
export const deadlineLabels:Record<string,string> = { unsure:"暂不确定", urgent:"1个月以内", normal:"1–3个月", flexible:"3个月以上" };
export const tierDetails:Record<ServiceTier,{name:string;priceCents:number;deliverable:string}> = {
  TASTER:{name:"单方案体验",priceCents:390,deliverable:"1 套成品首页方案；系统类项目为 1 套核心工作台方案；包含可下载的对应前端源码"},
  STANDARD:{name:"双方案对比",priceCents:590,deliverable:"2 套方向明显不同的成品首页方案；系统类项目为 2 套核心工作台方案；每套均包含可下载的对应前端源码"},
  EXPERIENCE:{name:"三方案优选",priceCents:790,deliverable:"3 套方向明显不同的成品首页方案；系统类项目为 3 套核心工作台方案；每套均包含可下载的对应前端源码"},
  DEEPENED:{name:"29 元深化原型",priceCents:2900,deliverable:"2–3 个关键页面、源码、说明与 1 次调整"},
  ASSESSMENT:{name:"99 元可行性方案",priceCents:9900,deliverable:"4–6 个关键界面、可运行原型与技术评估"},
};

export function bindings() {
  return {DB:getDatabase(),UPLOADS:getObjectStorage()};
}

let ready:Promise<void>|null = null;
export function ensureSchema() {
  if (ready) return ready;
  const { DB } = bindings();
  ready=DB.health().then(()=>undefined).catch((error)=>{ready=null;throw error});
  return ready;
}

export async function expireOrders() {
  await bindings().DB.prepare("UPDATE orders SET status='EXPIRED', payment_slot=NULL, updated_at=CURRENT_TIMESTAMP WHERE status IN ('PENDING','CONFIRMING') AND expires_at<=?")
    .bind(new Date().toISOString()).run();
}

function maskedEmail(email:string){
  const [local,domain]=email.split("@");
  if(!local||!domain)return "";
  return `${local.slice(0,1)}${local.length>1?"***":""}@${domain}`;
}

export function publicOrder(order:OrderRow, fileCount=0) {
  let proposal:unknown = null;
  try { proposal = order.proposal_json ? JSON.parse(order.proposal_json) : null; } catch {}
  return {
    orderNo:order.order_no, status:order.status, jobStage:order.job_stage, projectType:projectLabels[order.project_type] || order.project_type,
    amountCents:order.amount_cents, customerName:order.customer_name, idea:order.idea, features:order.features || "", deadline:deadlineLabels[order.deadline || ""] || "暂不确定", notificationEmail:maskedEmail(order.email||""),
    serviceTier:order.service_tier||"EXPERIENCE",serviceTierName:tierDetails[order.service_tier||"EXPERIENCE"].name,
    createdAt:order.created_at, expiresAt:order.expires_at, paidAt:order.paid_at, fileCount, failureReason:order.status === "FAILED" ? order.failure_reason : null,
    previewUrl:order.status === "PROPOSAL_READY" && order.preview_key ? `/api/orders/${order.public_token}/preview` : null,
    downloadUrl:!order.is_showcase && order.status === "PROPOSAL_READY" && order.artifact_key ? `/api/orders/${order.public_token}/download` : null,
    proposal:order.status === "PROPOSAL_READY" ? proposal : null, decision:order.decision,
    contactRequested:Boolean(order.contact_requested_at),
    isShowcase:Boolean(order.is_showcase),showcaseTitle:order.showcase_title,showcaseCategory:order.showcase_category,showcaseSummary:order.showcase_summary,
    manualPaymentReview:order.payment_diagnostic_status&& !["NONE","RECOVERED"].includes(order.payment_diagnostic_status)?{
      status:order.payment_diagnostic_status,
      message:order.payment_diagnostic_message||"",
      updatedAt:order.payment_diagnostic_updated_at,
    }:null,
  };
}
