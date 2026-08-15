import { NextResponse } from "next/server";
import { bindings, ensureSchema, projectLabels, type OrderRow } from "@/lib/order-store";
import { technicalContactRequestMail } from "@/lib/mail";

export async function POST(request:Request,{params}:{params:Promise<{token:string}>}){
  await ensureSchema();const {token}=await params;const {DB}=bindings();const order=await DB.prepare("SELECT * FROM orders WHERE public_token=?").bind(token).first<OrderRow>();if(!order)return NextResponse.json({error:"订单不存在"},{status:404});if(order.status!=="PROPOSAL_READY")return NextResponse.json({error:"方案尚未准备好"},{status:409});
  const payload=await request.json().catch(()=>({})) as {mobile?:unknown};const mobile=String(payload.mobile||"").replace(/\s+/g,"");if(!/^1\d{10}$/.test(mobile))return NextResponse.json({error:"请填写正确的11位手机号"},{status:400});
  if(!order.is_showcase&&order.contact_requested_at)return NextResponse.json({ok:true,message:"已经提交过联系申请，技术人员会尽快联系你。"});
  const origin=process.env.APP_URL||new URL(request.url).origin;const sent=await technicalContactRequestMail({orderNo:order.order_no,orderUrl:`${origin}/order/${order.public_token}`,customerName:order.customer_name,mobile,email:order.email||"",projectType:projectLabels[order.project_type]||order.project_type,idea:order.idea,isShowcase:Boolean(order.is_showcase)});
  if(!sent)return NextResponse.json({error:"通知暂时未发送成功，请稍后重试或直接添加技术 QQ"},{status:503});
  if(!order.is_showcase)await DB.prepare("UPDATE orders SET contact_mobile=?,contact_requested_at=CURRENT_TIMESTAMP,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(mobile,order.id).run();
  return NextResponse.json({ok:true,message:"联系申请已发送，技术人员会尽快通过手机号联系你。"});
}
