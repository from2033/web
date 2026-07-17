import { bindings, ensureSchema, type OrderRow } from "@/lib/order-store";

export async function GET(_request:Request,{params}:{params:Promise<{token:string}>}){
  await ensureSchema();const {token}=await params;const {DB,UPLOADS}=bindings();const order=await DB.prepare("SELECT * FROM orders WHERE public_token=?").bind(token).first<OrderRow>();
  if(!order||order.status!=="PROPOSAL_READY"||!order.preview_key)return new Response("预览暂未准备好",{status:404});const object=await UPLOADS.get(order.preview_key);if(!object)return new Response("预览文件不存在",{status:404});
  return new Response(object.body,{headers:{"content-type":"text/html; charset=utf-8","cache-control":"private, max-age=300","content-security-policy":"sandbox allow-scripts; default-src 'none'; img-src data: blob:; style-src 'unsafe-inline'; script-src 'unsafe-inline'; font-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'","x-content-type-options":"nosniff","referrer-policy":"no-referrer"}});
}
