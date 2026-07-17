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
  await DB.batch([
    DB.prepare("INSERT INTO order_feedback(order_id,message) VALUES(?,?)").bind(order.id,message),
    DB.prepare("UPDATE orders SET decision='REVISION_REQUESTED',updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(order.id),
  ]);
  return NextResponse.json({ok:true,message:"修改意见已记录，技术人员会结合你的补充重新确认方向。"});
}
