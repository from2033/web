import { NextResponse } from "next/server";
import { bindings, ensureSchema, type OrderRow } from "@/lib/order-store";

export async function POST(_request:Request,{params}:{params:Promise<{token:string}>}){
  await ensureSchema();const {token}=await params;const {DB}=bindings();const order=await DB.prepare("SELECT * FROM orders WHERE public_token=?").bind(token).first<OrderRow>();if(!order)return NextResponse.json({error:"订单不存在"},{status:404});if(order.status!=="PROPOSAL_READY")return NextResponse.json({error:"方案尚未准备好"},{status:409});
  await DB.prepare("UPDATE orders SET decision='ACCEPTED',updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(order.id).run();return NextResponse.json({ok:true,message:"已收到继续开发意向，技术人员会联系你确认正式范围与报价。"});
}
