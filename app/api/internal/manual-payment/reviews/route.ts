import { NextResponse } from "next/server";
import { isWorker } from "@/lib/codex-worker-auth";
import { bindings, ensureSchema, type OrderRow } from "@/lib/order-store";
import { ownerPaymentConfirmedMail } from "@/lib/mail";
import { claimPaymentByTradeNo } from "@/lib/payment";

const activeStates=["WAITING","CHECKING","RETRYING","NEEDS_ADMIN"];

export async function GET(request:Request) {
  if(!(await isWorker(request)))return NextResponse.json({error:"unauthorized"},{status:401});
  await ensureSchema();
  const rows=await bindings().DB.prepare(`SELECT * FROM orders WHERE payment_diagnostic_status IN ('WAITING','CHECKING','RETRYING','NEEDS_ADMIN') ORDER BY payment_diagnostic_updated_at ASC LIMIT 50`).all<OrderRow>();
  return NextResponse.json({ok:true,active:rows.results.length>0,items:rows.results.map(order=>({
    id:order.id,orderNo:order.order_no,status:order.status,amountCents:order.amount_cents,
    tradeNo:order.manual_trade_no,diagnosticStatus:order.payment_diagnostic_status,
    message:order.payment_diagnostic_message,updatedAt:order.payment_diagnostic_updated_at,
  }))});
}

export async function POST(request:Request) {
  if(!(await isWorker(request)))return NextResponse.json({error:"unauthorized"},{status:401});
  const payload=await request.json().catch(()=>({})) as {id?:unknown;action?:unknown;message?:unknown};
  const id=Number(payload.id);const action=String(payload.action||"").toUpperCase();const message=String(payload.message||"").slice(0,500);
  if(!Number.isSafeInteger(id)||id<=0||!["CHECKING","RETRY","NEEDS_ADMIN"].includes(action))return NextResponse.json({error:"invalid_request"},{status:400});
  await ensureSchema();const {DB}=bindings();
  const order=await DB.prepare("SELECT * FROM orders WHERE id=?").bind(id).first<OrderRow>();
  if(!order||!activeStates.includes(order.payment_diagnostic_status))return NextResponse.json({error:"review_not_found"},{status:404});
  if(action==="CHECKING"||action==="NEEDS_ADMIN"){
    const state=action==="CHECKING"?"CHECKING":"NEEDS_ADMIN";
    const copy=message||(state==="CHECKING"?"系统正在检查支付服务，请勿重复付款。":"自动修复未能完成，已通知管理员处理。");
    await DB.prepare("UPDATE orders SET payment_diagnostic_status=?,payment_diagnostic_message=?,payment_diagnostic_updated_at=CURRENT_TIMESTAMP,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(state,copy,id).run();
    return NextResponse.json({ok:true,status:state});
  }
  if(!order.manual_trade_no)return NextResponse.json({error:"trade_no_missing"},{status:409});
  await DB.prepare("UPDATE orders SET payment_diagnostic_status='RETRYING',payment_diagnostic_message='修复完成，正在按支付宝订单号重新核对',payment_diagnostic_updated_at=CURRENT_TIMESTAMP,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(id).run();
  try{
    const response=await claimPaymentByTradeNo({orderNo:order.order_no,amountCents:order.amount_cents,tradeNo:order.manual_trade_no,paymentIntentId:order.payment_intent_id});
    if(!response.ok){
      const copy=`重新核对仍未成功（支付中心 ${response.status}），已通知管理员处理。`;
      await DB.prepare("UPDATE orders SET payment_diagnostic_status='NEEDS_ADMIN',payment_diagnostic_message=?,payment_diagnostic_updated_at=CURRENT_TIMESTAMP,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(copy,id).run();
      return NextResponse.json({ok:false,status:"NEEDS_ADMIN",message:copy},{status:409});
    }
    const claim=await response.json() as {payment:{trade_no:string}};
    const updated=await DB.prepare("UPDATE orders SET status='PAID',job_stage='QUEUED',trade_no=?,paid_at=CURRENT_TIMESTAMP,payment_slot=NULL,payment_diagnostic_status='RECOVERED',payment_diagnostic_message='支付服务已恢复，付款已确认',payment_diagnostic_updated_at=CURRENT_TIMESTAMP,updated_at=CURRENT_TIMESTAMP WHERE id=? AND status IN ('PENDING','CONFIRMING','EXPIRED')").bind(claim.payment.trade_no,id).run();
    if(updated.meta.changes)await ownerPaymentConfirmedMail({orderNo:order.order_no,amountCents:order.amount_cents,tradeNo:claim.payment.trade_no,source:"automatic"});
    return NextResponse.json({ok:true,status:updated.meta.changes?"RECOVERED":"ALREADY_PROCESSED"});
  }catch{
    const copy="重新连接支付中心失败，已通知管理员处理。";
    await DB.prepare("UPDATE orders SET payment_diagnostic_status='NEEDS_ADMIN',payment_diagnostic_message=?,payment_diagnostic_updated_at=CURRENT_TIMESTAMP,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(copy,id).run();
    return NextResponse.json({ok:false,status:"NEEDS_ADMIN",message:copy},{status:503});
  }
}
