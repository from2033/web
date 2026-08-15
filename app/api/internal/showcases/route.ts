import { NextResponse } from "next/server";
import { isWorker } from "@/lib/codex-worker-auth";
import { bindings, ensureSchema, projectLabels, type OrderRow } from "@/lib/order-store";

type ShowcaseInput={slug?:unknown;title?:unknown;category?:unknown;summary?:unknown;projectType?:unknown;idea?:unknown;features?:unknown;priority?:unknown};
function clean(value:unknown,max:number){return String(value??"").trim().slice(0,max)}
function random(bytes=24){const data=crypto.getRandomValues(new Uint8Array(bytes));return Array.from(data,(value)=>value.toString(16).padStart(2,"0")).join("")}

export async function GET(request:Request){
  if(!(await isWorker(request)))return NextResponse.json({error:"unauthorized"},{status:401});
  await ensureSchema();const {DB}=bindings();const rows=await DB.prepare("SELECT id,order_no,public_token,showcase_slug,showcase_title,showcase_category,status,job_stage,showcase_published,showcase_priority,created_at,delivered_at FROM orders WHERE is_showcase=1 ORDER BY showcase_priority DESC,created_at").all();
  return NextResponse.json({items:rows.results});
}

export async function POST(request:Request){
  if(!(await isWorker(request)))return NextResponse.json({error:"unauthorized"},{status:401});
  await ensureSchema();
  const payload=await request.json().catch(()=>null) as ShowcaseInput|null;
  const slug=clean(payload?.slug,80).toLowerCase();const title=clean(payload?.title,100);const category=clean(payload?.category,40);const summary=clean(payload?.summary,240);const projectType=clean(payload?.projectType,30);const idea=clean(payload?.idea,5000);const features=clean(payload?.features,3000);const priority=Math.max(0,Math.min(999,Number(payload?.priority)||0));
  if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug))return NextResponse.json({error:"invalid_slug"},{status:400});
  if(!title||!category||summary.length<20||idea.length<60||!projectLabels[projectType])return NextResponse.json({error:"incomplete_showcase_spec"},{status:400});
  const {DB}=bindings();const existing=await DB.prepare("SELECT * FROM orders WHERE showcase_slug=?").bind(slug).first<OrderRow>();
  if(existing)return NextResponse.json({ok:true,created:false,id:String(existing.id),orderNo:existing.order_no,status:existing.status,orderUrl:`/order/${existing.public_token}`});
  const orderNo=`DEMO${Date.now().toString(36).toUpperCase()}${random(2).toUpperCase()}`;const publicToken=random();
  const result=await DB.prepare(`INSERT INTO orders (order_no,public_token,is_showcase,showcase_published,showcase_slug,showcase_title,showcase_category,showcase_summary,showcase_priority,status,project_type,amount_cents,payment_slot,customer_name,mobile,email,service_tier,idea,features,deadline,job_stage,paid_at,expires_at) VALUES (?,?,?,?,?,?,?,?,?,'PAID',?,0,NULL,'5656AI 示范项目','13800000000',NULL,'TASTER',?,?,'flexible','QUEUED',CURRENT_TIMESTAMP,'2099-12-31T23:59:59.000Z')`).bind(orderNo,publicToken,1,0,slug,title,category,summary,priority,projectType,idea,features||null).run();
  return NextResponse.json({ok:true,created:true,id:String(result.meta.last_row_id),orderNo,orderUrl:`/order/${publicToken}`},{status:201});
}
