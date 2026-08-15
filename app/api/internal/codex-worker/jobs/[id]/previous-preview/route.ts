import { isWorker, validLease } from "@/lib/codex-worker-auth";
import { bindings, ensureSchema, type OrderRow } from "@/lib/order-store";

export async function GET(request:Request,{params}:{params:Promise<{id:string}>}){
  if(!(await isWorker(request)))return new Response("unauthorized",{status:401});
  await ensureSchema();
  const {id}=await params;
  const {DB,UPLOADS}=bindings();
  const order=await DB.prepare("SELECT * FROM orders WHERE id=?").bind(id).first<OrderRow>();
  if(!order||order.status!=="PROCESSING"||!(await validLease(order.lease_hash,request.headers.get("x-job-lease"))))return new Response("invalid_or_expired_lease",{status:409});
  if(!order.preview_key)return new Response("previous_preview_missing",{status:404});
  const object=await UPLOADS.get(order.preview_key);
  if(!object)return new Response("previous_preview_missing",{status:404});
  return new Response(object.body,{headers:{"content-type":"text/html; charset=utf-8","cache-control":"private, no-store","x-content-type-options":"nosniff"}});
}
