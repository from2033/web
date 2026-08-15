import { NextResponse } from "next/server";
import { bindings, ensureSchema, type OrderRow } from "@/lib/order-store";

export async function POST(request:Request,{params}:{params:Promise<{token:string}>}){
  await ensureSchema();
  const {token}=await params;
  const payload=await request.json().catch(()=>null) as {message?:unknown}|null;
  const message=String(payload?.message||"").trim().slice(0,1200);
  if(message.length<10)return NextResponse.json({error:"请至少用10个字说明需要调整的地方"},{status:400});
  const {DB}=bindings();
  const order=await DB.prepare("SELECT * FROM orders WHERE public_token=?").bind(token).first<OrderRow>();
  if(!order)return NextResponse.json({error:"订单不存在"},{status:404});
  if(order.status!=="PROPOSAL_READY")return NextResponse.json({error:"方案尚未准备好"},{status:409});
  if(["TASTER","STANDARD","EXPERIENCE"].includes(order.service_tier))return NextResponse.json({error:"首页方案体验套餐按所选方案数量交付，不包含免费修改；如需继续修改，可以选择29元深化制作"},{status:409});
  const used=await DB.prepare("SELECT COUNT(*) AS count FROM order_feedback WHERE order_id=?").bind(order.id).first<{count:number}>();
  if((used?.count||0)>0||order.decision==="REVISION_REQUESTED")return NextResponse.json({error:"本单的一次免费微调已经使用；如需继续调整，可以选择29元深化原型"},{status:409});
  await DB.batch([
    DB.prepare("INSERT INTO order_feedback(order_id,message) VALUES(?,?)").bind(order.id,message),
    DB.prepare("UPDATE orders SET status='PAID',job_stage='QUEUED',decision='REVISION_REQUESTED',attempts=0,worker_id=NULL,lease_hash=NULL,lease_until=NULL,failure_reason=NULL,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(order.id),
  ]);
  return NextResponse.json({ok:true,message:"免费微调已提交，正在按你的意见重新进入制作队列。"});
}
