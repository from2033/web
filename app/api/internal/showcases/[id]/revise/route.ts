import { NextResponse } from "next/server";
import { isWorker } from "@/lib/codex-worker-auth";
import { bindings, ensureSchema, type OrderRow } from "@/lib/order-store";

export async function POST(request:Request,{params}:{params:Promise<{id:string}>}){
  if(!(await isWorker(request)))return NextResponse.json({error:"unauthorized"},{status:401});
  await ensureSchema();const {id}=await params;const payload=await request.json().catch(()=>null) as {message?:unknown}|null;const message=String(payload?.message||"").trim().slice(0,2000);if(message.length<10)return NextResponse.json({error:"revision_message_required"},{status:400});
  const {DB}=bindings();const order=await DB.prepare("SELECT * FROM orders WHERE id=? AND is_showcase=1").bind(id).first<OrderRow>();if(!order)return NextResponse.json({error:"showcase_not_found"},{status:404});if(order.status!=="PROPOSAL_READY")return NextResponse.json({error:"showcase_not_ready_for_revision"},{status:409});
  await DB.batch([DB.prepare("INSERT INTO order_feedback(order_id,message) VALUES(?,?)").bind(order.id,message),DB.prepare("UPDATE orders SET status='PAID',job_stage='QUEUED',decision='REVISION_REQUESTED',showcase_published=0,attempts=0,worker_id=NULL,lease_hash=NULL,lease_until=NULL,failure_reason=NULL,updated_at=CURRENT_TIMESTAMP WHERE id=?").bind(order.id)]);
  return NextResponse.json({ok:true,status:"QUEUED",orderNo:order.order_no});
}
