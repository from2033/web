import { NextResponse } from "next/server";
import { bindings, ensureSchema, expireOrders, publicOrder, type OrderRow } from "@/lib/order-store";
import { ownerPaymentConfirmedMail } from "@/lib/mail";
import { paymentConfigured, paymentRequest } from "@/lib/payment";

export async function GET(_request:Request,{params}:{params:Promise<{token:string}>}){
  await ensureSchema();await expireOrders();const {token}=await params;const {DB}=bindings();let order=await DB.prepare("SELECT * FROM orders WHERE public_token=?").bind(token).first<OrderRow>();
  if(!order)return NextResponse.json({error:"订单不存在"},{status:404});
  if(["PENDING","CONFIRMING"].includes(order.status)){
    const created=new Date(order.created_at).getTime();
    const path=order.payment_intent_id?`/v1/payment-intents/${encodeURIComponent(order.order_no)}/claim`:"/v1/claims";
    const body=JSON.stringify(order.payment_intent_id?{}:{businessOrderId:order.order_no,amountCents:order.amount_cents,from:new Date(created-60_000).toISOString()});
    try{const response=await paymentRequest(path,{method:"POST",body});if(response.ok){const claim=await response.json() as {payment:{trade_no:string}};const updated=await DB.prepare("UPDATE orders SET status='PAID',job_stage='QUEUED',trade_no=?,paid_at=CURRENT_TIMESTAMP,payment_slot=NULL,payment_diagnostic_status='RECOVERED',payment_diagnostic_message='付款已自动核对成功',payment_diagnostic_updated_at=CURRENT_TIMESTAMP,updated_at=CURRENT_TIMESTAMP WHERE id=? AND status IN ('PENDING','CONFIRMING')").bind(claim.payment.trade_no,order.id).run();if(updated.meta.changes)await ownerPaymentConfirmedMail({orderNo:order.order_no,amountCents:order.amount_cents,tradeNo:claim.payment.trade_no,source:"automatic"});}else if(response.status>=500){await DB.prepare("UPDATE orders SET status='CONFIRMING',updated_at=CURRENT_TIMESTAMP WHERE id=? AND status='PENDING'").bind(order.id).run();}}catch{}
    order=(await DB.prepare("SELECT * FROM orders WHERE id=?").bind(order.id).first<OrderRow>())!;
  }
  const count=await DB.prepare("SELECT COUNT(*) AS count FROM order_files WHERE order_id=?").bind(order.id).first<{count:number}>();
  return NextResponse.json({...publicOrder(order,Number(count?.count||0)),paymentConfigured:paymentConfigured()});
}
