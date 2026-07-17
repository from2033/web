import { NextResponse } from "next/server";
import { bindings, ensureSchema, type OrderRow } from "@/lib/order-store";
import { paymentRequest } from "@/lib/payment";

export async function POST(request:Request,{params}:{params:Promise<{token:string}>}){
  await ensureSchema();const {token}=await params;const payload=await request.json().catch(()=>({})) as {tradeNo?:unknown};const tradeNo=String(payload.tradeNo||"").trim();if(tradeNo.length<6||tradeNo.length>100)return NextResponse.json({error:"请输入有效的支付宝订单号"},{status:400});
  const {DB}=bindings();const order=await DB.prepare("SELECT * FROM orders WHERE public_token=?").bind(token).first<OrderRow>();if(!order)return NextResponse.json({error:"订单不存在"},{status:404});if(!["PENDING","CONFIRMING"].includes(order.status))return NextResponse.json({ok:true});
  const body=JSON.stringify({businessOrderId:order.order_no,amountCents:order.amount_cents,tradeNo});
  try{const response=await paymentRequest("/v1/claims",{method:"POST",body});if(!response.ok)return NextResponse.json({error:response.status===404?"暂未找到对应流水，请确认金额和订单号":"流水核对失败，请稍后重试"},{status:response.status===404?404:503});const claim=await response.json() as {payment:{trade_no:string}};await DB.prepare("UPDATE orders SET status='PAID',job_stage='QUEUED',trade_no=?,paid_at=CURRENT_TIMESTAMP,payment_slot=NULL,updated_at=CURRENT_TIMESTAMP WHERE id=? AND status IN ('PENDING','CONFIRMING')").bind(claim.payment.trade_no,order.id).run();return NextResponse.json({ok:true});}catch{return NextResponse.json({error:"支付中心暂时不可用，请稍后重试"},{status:503});}
}
