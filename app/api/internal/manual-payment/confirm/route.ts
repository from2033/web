import { NextResponse } from "next/server";
import { bindings, ensureSchema, type OrderRow } from "@/lib/order-store";
import { verifyManualPaymentToken } from "@/lib/manual-payment";
import { ownerPaymentConfirmedMail } from "@/lib/mail";
import { claimPaymentByTradeNo, paymentRequest } from "@/lib/payment";

function redirect(request:Request,token:string,result:string){
  const url=new URL("/admin/confirm-payment",request.url);
  url.searchParams.set("token",token);
  url.searchParams.set("result",result);
  return NextResponse.redirect(url,{status:303});
}

export async function POST(request:Request){
  const form=await request.formData().catch(()=>null);
  const token=String(form?.get("token")||"");
  const payload=token?await verifyManualPaymentToken(token):null;
  if(!payload)return redirect(request,token,"invalid");
  await ensureSchema();
  const {DB}=bindings();
  const order=await DB.prepare("SELECT * FROM orders WHERE id=?").bind(payload.orderId).first<OrderRow>();
  if(!order)return redirect(request,token,"invalid");
  if(["PAID","PROCESSING","PROPOSAL_READY"].includes(order.status))return redirect(request,token,"already_confirmed");
  if(!["PENDING","CONFIRMING","EXPIRED"].includes(order.status))return redirect(request,token,"invalid_state");

  let confirmedTradeNo=payload.tradeNo;
  let claimed=false;
  try{
    const response=await claimPaymentByTradeNo({orderNo:order.order_no,amountCents:order.amount_cents,tradeNo:payload.tradeNo,paymentIntentId:order.payment_intent_id});
    if(response.ok){
      const result=await response.json() as {payment:{trade_no:string}};
      confirmedTradeNo=result.payment.trade_no;
      claimed=true;
    }
  }catch{}
  if(!claimed&&order.payment_intent_id){
    await paymentRequest(`/v1/payment-intents/${encodeURIComponent(order.order_no)}/cancel`,{method:"POST",body:"{}"}).catch(()=>null);
  }
  const updated=await DB.prepare("UPDATE orders SET status='PAID',job_stage='QUEUED',trade_no=?,paid_at=CURRENT_TIMESTAMP,payment_slot=NULL,payment_diagnostic_status='RECOVERED',payment_diagnostic_message='管理员已确认付款',payment_diagnostic_updated_at=CURRENT_TIMESTAMP,updated_at=CURRENT_TIMESTAMP WHERE id=? AND status IN ('PENDING','CONFIRMING','EXPIRED')")
    .bind(confirmedTradeNo,order.id).run();
  if(updated.meta.changes){
    await ownerPaymentConfirmedMail({orderNo:order.order_no,amountCents:order.amount_cents,tradeNo:confirmedTradeNo,source:"manual"});
  }
  return redirect(request,token,updated.meta.changes?"confirmed":"already_confirmed");
}
