import { NextResponse } from "next/server";
import { bindings, ensureSchema, expireOrders, projectLabels, tierDetails, type ServiceTier } from "@/lib/order-store";
import { orderMail } from "@/lib/mail";

function json(body:unknown,init?:ResponseInit){const response=NextResponse.json(body,init);response.headers.set("access-control-allow-origin","https://web.5656ai.com");response.headers.set("vary","Origin");return response;}
export async function OPTIONS(){return new Response(null,{status:204,headers:{"access-control-allow-origin":"https://web.5656ai.com","access-control-allow-methods":"POST, OPTIONS","access-control-allow-headers":"content-type","access-control-max-age":"86400"}});}

const allowedTypes=new Set(["application/pdf","application/msword","application/vnd.openxmlformats-officedocument.wordprocessingml.document","text/plain","image/jpeg","image/png","application/zip","application/x-zip-compressed"]);
function random(bytes=24){const data=crypto.getRandomValues(new Uint8Array(bytes));return Array.from(data,(value)=>value.toString(16).padStart(2,"0")).join("");}
function value(form:FormData,key:string,max=4000){return String(form.get(key)??"").trim().slice(0,max);}
function safeName(name:string){return name.replace(/[^\p{L}\p{N}._-]+/gu,"_").slice(-120)||"upload";}

export async function POST(request:Request){
  await ensureSchema(); await expireOrders();
  const form=await request.formData().catch(()=>null); if(!form)return json({error:"提交内容无法读取"},{status:400});
  const customerName=value(form,"customerName",40); const mobile=value(form,"mobile",30).replace(/\s+/g,""); const wechat=value(form,"wechat",80);const email=value(form,"email",180).toLowerCase();
  const serviceTier=(value(form,"serviceTier",20)||"EXPERIENCE") as ServiceTier;
  const projectType=value(form,"projectType",30); const idea=value(form,"idea"); const features=value(form,"features",2000); const references=value(form,"references",1000); const deadline=value(form,"deadline",30); const accepted=form.get("accepted") === "on";
  if(!projectLabels[projectType])return json({error:"请选择项目类型"},{status:400});
  if(!customerName||!/^1\d{10}$/.test(mobile))return json({error:"请填写称呼和有效的中国大陆手机号"},{status:400});
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return json({error:"请填写有效邮箱，以便找回订单"},{status:400});
  if(!tierDetails[serviceTier])return json({error:"请选择体验套餐"},{status:400});
  if(idea.length<20)return json({error:"请至少用20个字说说你的想法"},{status:400});
  if(!accepted)return json({error:"请先阅读并同意1元体验服务说明"},{status:400});
  const files=form.getAll("files").filter((entry):entry is File=>entry instanceof File&&entry.size>0);
  if(files.length>3)return json({error:"一次最多上传3个文件"},{status:400});
  for(const file of files){if(file.size>10*1024*1024)return json({error:`${file.name} 超过10MB`},{status:413});if(!allowedTypes.has(file.type)&&!(/\.(pdf|docx?|txt|jpe?g|png|zip)$/i.test(file.name)))return json({error:`${file.name} 的格式暂不支持`},{status:400});}

  const {DB,UPLOADS}=bindings(); const orderNo=`WEB${Date.now().toString(36).toUpperCase()}${random(2).toUpperCase()}`; const publicToken=random(); const expiresAt=new Date(Date.now()+30*60_000).toISOString();
  const active=await DB.prepare("SELECT payment_slot FROM orders WHERE payment_slot IS NOT NULL").all<{payment_slot:number}>(); const used=new Set(active.results.map((row)=>row.payment_slot));
  let orderId:number|null=null; let amountCents=tierDetails[serviceTier].priceCents;const baseAmount=tierDetails[serviceTier].priceCents;
  for(const candidate of Array.from({length:20},(_,index)=>baseAmount-index)){
    if(used.has(candidate))continue;
    try{const result=await DB.prepare(`INSERT INTO orders (order_no,public_token,project_type,amount_cents,payment_slot,customer_name,mobile,wechat,email,service_tier,idea,features,reference_sites,deadline,expires_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).bind(orderNo,publicToken,projectType,candidate,candidate,customerName,mobile,wechat||null,email,serviceTier,idea,features||null,references||null,deadline||null,expiresAt).run();orderId=Number(result.meta.last_row_id);amountCents=candidate;break;}catch(error){if(!String(error).toLowerCase().includes("unique"))throw error;}
  }
  if(!orderId)return json({error:"当前体验订单较多，请稍后再试"},{status:503});
  const uploaded:string[]=[];
  try{for(const file of files){const key=`orders/${orderNo}/input/${random(8)}-${safeName(file.name)}`;await UPLOADS.put(key,file.stream(),{httpMetadata:{contentType:file.type||"application/octet-stream"}});uploaded.push(key);await DB.prepare("INSERT INTO order_files(order_id,object_key,original_name,content_type,size_bytes) VALUES(?,?,?,?,?)").bind(orderId,key,file.name.slice(0,240),file.type||"application/octet-stream",file.size).run();}}
  catch{await Promise.all(uploaded.map((key)=>UPLOADS.delete(key)));await DB.prepare("DELETE FROM orders WHERE id=?").bind(orderId).run();return json({error:"资料保存失败，请稍后重试"},{status:503});}
  const origin=process.env.APP_URL||new URL(request.url).origin;await orderMail(email,customerName,orderNo,`${origin}/order/${publicToken}`);
  return json({orderNo,amountCents,paymentUrl:`/order/${publicToken}`},{status:201});
}
