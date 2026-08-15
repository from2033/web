import { NextResponse } from "next/server";
import { bindings, ensureSchema, expireOrders, projectLabels, tierDetails, type ServiceTier } from "@/lib/order-store";
import { newOrderOwnerMail, orderMail } from "@/lib/mail";
import { paymentRequest } from "@/lib/payment";
import { requireAdaptiveCaptcha } from "@/lib/adaptive-captcha";

function json(body:unknown,init?:ResponseInit){const response=NextResponse.json(body,init);response.headers.set("access-control-allow-origin","https://web.5656ai.com");response.headers.set("vary","Origin");return response;}
export async function OPTIONS(){return new Response(null,{status:204,headers:{"access-control-allow-origin":"https://web.5656ai.com","access-control-allow-methods":"POST, OPTIONS","access-control-allow-headers":"content-type, x-aliyun-captcha-verify-param","access-control-max-age":"86400"}});}

const allowedTypes=new Set(["application/pdf","application/msword","application/vnd.openxmlformats-officedocument.wordprocessingml.document","text/plain","image/jpeg","image/png","application/zip","application/x-zip-compressed"]);
function random(bytes=24){const data=crypto.getRandomValues(new Uint8Array(bytes));return Array.from(data,(value)=>value.toString(16).padStart(2,"0")).join("");}
function value(form:FormData,key:string,max=4000){return String(form.get(key)??"").trim().slice(0,max);}
function safeName(name:string){return name.replace(/[^\p{L}\p{N}._-]+/gu,"_").slice(-120)||"upload";}
function inferProjectType(idea:string,features:string){
  const text=`${idea} ${features}`.toLowerCase();
  const rules:[keyof typeof projectLabels,RegExp][]=[
    ["store",/商城|电商|购物|购物车|商品下单|在线交易|店铺|shop|e-?commerce/],
    ["system",/crm|erp|oa|进销存|审批|生产管理|库存|客户管理|会员管理|订单管理|排班|业务系统/],
    ["admin",/管理后台|运营后台|数据后台|控制台|dashboard|admin/],
    ["tool",/在线工具|计算器|查询工具|生成器|转换器|小工具|calculator|generator/],
    ["website",/官网|企业网站|品牌网站|品牌站|展示网站|落地页|宣传页|门户|website|landing page/],
  ];
  return rules.find(([,pattern])=>pattern.test(text))?.[0]||"other";
}

export async function POST(request:Request){
  await ensureSchema(); await expireOrders();
  const captcha=await requireAdaptiveCaptcha(request,{action:"order",limit:3});if(captcha)return captcha;
  const form=await request.formData().catch(()=>null); if(!form)return json({error:"提交内容无法读取"},{status:400});
  const customerName=value(form,"customerName",40)||"客户"; const mobile=value(form,"mobile",30).replace(/\s+/g,""); const wechat=value(form,"wechat",80);const email=value(form,"email",180).toLowerCase();
  const idempotencyKey=value(form,"idempotencyKey",80).toLowerCase();
  const serviceTier=(value(form,"serviceTier",20)||"EXPERIENCE") as ServiceTier;
  const idea=String(form.get("idea")??"").trim(); const features=value(form,"features",2000); const requestedProjectType=value(form,"projectType",30); const projectType=projectLabels[requestedProjectType]?requestedProjectType:inferProjectType(idea,features); const references=value(form,"references",1000); const accepted=form.get("accepted") === "on";
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(idempotencyKey))return json({error:"订单标识无效，请刷新页面后重试"},{status:400});
  if(mobile&&!/^1\d{10}$/.test(mobile))return json({error:"手机号格式不正确，也可以留空"},{status:400});
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return json({error:"请填写有效邮箱，以便找回订单"},{status:400});
  if(!tierDetails[serviceTier])return json({error:"请选择体验套餐"},{status:400});
  if(idea.length<20)return json({error:"请至少用20个字说说你的想法"},{status:400});
  if(idea.length>2000)return json({error:"需求描述最多 2000 字，请保留主要目标和大体思路"},{status:400});
  if(!accepted)return json({error:"请先阅读并同意体验服务说明"},{status:400});
  const files=form.getAll("files").filter((entry):entry is File=>entry instanceof File&&entry.size>0);
  if(files.length>3)return json({error:"一次最多上传3个文件"},{status:400});
  if(files.reduce((total,file)=>total+file.size,0)>10*1024*1024)return json({error:"全部补充资料合计不能超过10MB"},{status:413});
  for(const file of files){if(file.size>5*1024*1024)return json({error:`${file.name} 超过5MB`},{status:413});if(!allowedTypes.has(file.type)&&!(/\.(pdf|docx?|txt|jpe?g|png|zip)$/i.test(file.name)))return json({error:`${file.name} 的格式暂不支持`},{status:400});}

  const {DB,UPLOADS}=bindings();
  const existing=await DB.prepare("SELECT public_token,amount_cents FROM orders WHERE idempotency_key=?").bind(idempotencyKey).first<{public_token:string;amount_cents:number}>();
  if(existing)return json({amountCents:existing.amount_cents,paymentUrl:`/order/${existing.public_token}`},{status:200});
  const orderNo=`WEB${idempotencyKey.replaceAll("-","").toUpperCase()}`; const publicToken=random();
  const baseAmount=tierDetails[serviceTier].priceCents;
  let intent:{intentId:string;amountCents:number;expiresAt:string};
  try{
    const body=JSON.stringify({businessOrderId:orderNo,baseAmountCents:baseAmount,minDiscountCents:0,maxDiscountCents:19,ttlSeconds:1800});
    const response=await paymentRequest("/v1/payment-intents",{method:"POST",body});
    if(!response.ok)return json({error:"暂时无法分配付款金额，请稍后再试"},{status:503});
    const data=await response.json() as {intent:typeof intent};intent=data.intent;
  }catch{return json({error:"支付中心暂时不可用，请稍后再试"},{status:503});}
  let orderId:number;const amountCents=intent.amountCents;const expiresAt=intent.expiresAt;
  try{
    const result=await DB.prepare(`INSERT INTO orders (order_no,public_token,project_type,amount_cents,payment_slot,payment_intent_id,idempotency_key,customer_name,mobile,wechat,email,service_tier,idea,features,reference_sites,deadline,expires_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).bind(orderNo,publicToken,projectType,amountCents,amountCents,intent.intentId,idempotencyKey,customerName,mobile,wechat||null,email,serviceTier,idea,features||null,references||null,null,expiresAt).run();
    orderId=Number(result.meta.last_row_id);
  }catch{
    const duplicate=await DB.prepare("SELECT public_token,amount_cents FROM orders WHERE idempotency_key=?").bind(idempotencyKey).first<{public_token:string;amount_cents:number}>().catch(()=>null);
    if(duplicate)return json({amountCents:duplicate.amount_cents,paymentUrl:`/order/${duplicate.public_token}`},{status:200});
    await paymentRequest(`/v1/payment-intents/${encodeURIComponent(orderNo)}/cancel`,{method:"POST",body:"{}"}).catch(()=>null);
    return json({error:"订单创建失败，请稍后再试"},{status:503});
  }
  const uploaded:string[]=[];
  try{for(const file of files){const key=`orders/${orderNo}/input/${random(8)}-${safeName(file.name)}`;await UPLOADS.put(key,file.stream(),{httpMetadata:{contentType:file.type||"application/octet-stream"}});uploaded.push(key);await DB.prepare("INSERT INTO order_files(order_id,object_key,original_name,content_type,size_bytes) VALUES(?,?,?,?,?)").bind(orderId,key,file.name.slice(0,240),file.type||"application/octet-stream",file.size).run();}}
  catch{await Promise.all(uploaded.map((key)=>UPLOADS.delete(key)));await DB.prepare("DELETE FROM orders WHERE id=?").bind(orderId).run();await paymentRequest(`/v1/payment-intents/${encodeURIComponent(orderNo)}/cancel`,{method:"POST",body:"{}"}).catch(()=>null);return json({error:"资料保存失败，请稍后重试"},{status:503});}
  const origin=process.env.APP_URL||new URL(request.url).origin;const orderUrl=`${origin}/order/${publicToken}`;
  await Promise.all([
    orderMail(email,customerName,orderNo,orderUrl,tierDetails[serviceTier].name,amountCents),
    newOrderOwnerMail({orderNo,orderUrl,amountCents,tierName:tierDetails[serviceTier].name,customerName,email,mobile,projectType:projectLabels[projectType],idea})
  ]);
  return json({orderNo,amountCents,paymentUrl:`/order/${publicToken}`},{status:201});
}
