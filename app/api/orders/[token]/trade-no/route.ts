import { NextResponse } from "next/server";
import { bindings, ensureSchema, type OrderRow } from "@/lib/order-store";
import { createManualPaymentReviewUrl } from "@/lib/manual-payment";
import { manualPaymentReviewMail } from "@/lib/mail";
import { claimPaymentByTradeNo } from "@/lib/payment";
import { requireAdaptiveCaptcha } from "@/lib/adaptive-captcha";

export async function POST(request:Request,{params}:{params:Promise<{token:string}>}){
  await ensureSchema();
  const captcha=await requireAdaptiveCaptcha(request,{action:"payment",limit:2});if(captcha)return captcha;
  const {token}=await params;
  const payload=await request.json().catch(()=>({})) as {tradeNo?:unknown};
  const tradeNo=String(payload.tradeNo||"").trim();
  if(tradeNo.length<6||tradeNo.length>100)return NextResponse.json({error:"请输入有效的支付宝订单号"},{status:400});
  const {DB}=bindings();
  const order=await DB.prepare("SELECT * FROM orders WHERE public_token=?").bind(token).first<OrderRow>();
  if(!order)return NextResponse.json({error:"订单不存在"},{status:404});
  if(["PAID","PROCESSING","PROPOSAL_READY"].includes(order.status))return NextResponse.json({ok:true});
  if(!["PENDING","CONFIRMING","EXPIRED"].includes(order.status))return NextResponse.json({error:"当前订单状态不能核查付款"},{status:409});

  const origin=process.env.APP_URL||new URL(request.url).origin;
  const reviewUrl=await createManualPaymentReviewUrl(origin,order.id,tradeNo);
  const notifyFailure=async(reason:string)=>manualPaymentReviewMail({
    success:false,orderNo:order.order_no,amountCents:order.amount_cents,tradeNo,reason,reviewUrl
  });
  const queueReview=async(reason:string)=>{
    await DB.prepare("UPDATE orders SET manual_trade_no=?,payment_diagnostic_status='WAITING',payment_diagnostic_message=?,payment_diagnostic_updated_at=CURRENT_TIMESTAMP,updated_at=CURRENT_TIMESTAMP WHERE id=? AND status IN ('PENDING','CONFIRMING','EXPIRED')")
      .bind(tradeNo,reason,order.id).run();
    await notifyFailure(reason);
    return NextResponse.json({ok:true,reviewPending:true,message:"已提交系统诊断，请勿重复付款。本页会自动更新处理进度。"},{status:202});
  };
  try{
    const response=await claimPaymentByTradeNo({orderNo:order.order_no,amountCents:order.amount_cents,tradeNo,paymentIntentId:order.payment_intent_id});
    if(!response.ok){
      const reason=response.status===404?"支付中心暂未找到对应流水，请人工核对支付宝到账记录。":"支付中心暂时无法完成核查。";
      return queueReview(reason);
    }
    const claim=await response.json() as {payment:{trade_no:string}};
    await DB.prepare("UPDATE orders SET status='PAID',job_stage='QUEUED',trade_no=?,paid_at=CURRENT_TIMESTAMP,payment_slot=NULL,payment_diagnostic_status='RECOVERED',payment_diagnostic_message='付款已核对成功',payment_diagnostic_updated_at=CURRENT_TIMESTAMP,updated_at=CURRENT_TIMESTAMP WHERE id=? AND status IN ('PENDING','CONFIRMING','EXPIRED')")
      .bind(claim.payment.trade_no,order.id).run();
    await manualPaymentReviewMail({success:true,orderNo:order.order_no,amountCents:order.amount_cents,tradeNo:claim.payment.trade_no});
    return NextResponse.json({ok:true});
  }catch{
    return queueReview("支付中心连接失败，系统已开始诊断。");
  }
}
