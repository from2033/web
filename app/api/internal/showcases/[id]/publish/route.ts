import { NextResponse } from "next/server";
import { isWorker } from "@/lib/codex-worker-auth";
import { bindings, ensureSchema, type OrderRow } from "@/lib/order-store";

export async function POST(request:Request,{params}:{params:Promise<{id:string}>}){
  if(!(await isWorker(request)))return NextResponse.json({error:"unauthorized"},{status:401});
  await ensureSchema();const {id}=await params;const {DB}=bindings();const order=await DB.prepare("SELECT * FROM orders WHERE id=? AND is_showcase=1").bind(id).first<OrderRow>();
  if(!order)return NextResponse.json({error:"showcase_not_found"},{status:404});
  if(order.status!=="PROPOSAL_READY"||!order.preview_key||!order.proposal_json)return NextResponse.json({error:"showcase_not_ready"},{status:409});
  await DB.prepare("UPDATE orders SET showcase_published=1,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(order.id).run();
  return NextResponse.json({ok:true,orderNo:order.order_no,orderUrl:`/order/${order.public_token}`});
}
