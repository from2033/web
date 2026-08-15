import { NextResponse } from "next/server";
import { bindings, ensureSchema, tierDetails, type OrderRow } from "@/lib/order-store";
import { orderMail } from "@/lib/mail";
import { paymentRequest } from "@/lib/payment";

function random(bytes=24){const data=crypto.getRandomValues(new Uint8Array(bytes));return Array.from(data,(value)=>value.toString(16).padStart(2,"0")).join("");}

export async function POST(request:Request,{params}:{params:Promise<{token:string}>}){
  await ensureSchema();
  const {token}=await params;
  const {DB,UPLOADS}=bindings();
  const parent=await DB.prepare("SELECT * FROM orders WHERE public_token=?").bind(token).first<OrderRow>();
  if(!parent)return NextResponse.json({error:"原订单不存在"},{status:404});
  if(parent.status!=="PROPOSAL_READY")return NextResponse.json({error:"请等待当前体验交付完成后再深化"},{status:409});
  const payload=parent.is_showcase?await request.json().catch(()=>({})) as {customerName?:unknown;mobile?:unknown;email?:unknown}:{};
  const customerName=parent.is_showcase?String("customerName" in payload?payload.customerName||"":"").trim().slice(0,40):parent.customer_name;
  const mobile=parent.is_showcase?String("mobile" in payload?payload.mobile||"":"").trim():parent.mobile;
  const email=parent.is_showcase?String("email" in payload?payload.email||"":"").trim().toLowerCase().slice(0,180):parent.email;
  if(parent.is_showcase&&(!customerName||!/^1[0-9]{10}$/.test(mobile)||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email||"")))return NextResponse.json({error:"请填写正确的称呼、手机号和邮箱"},{status:400});
  if(!parent.is_showcase){const existing=await DB.prepare("SELECT public_token FROM orders WHERE parent_order_id=? AND service_tier='DEEPENED' AND status NOT IN ('EXPIRED','FAILED') ORDER BY id DESC LIMIT 1").bind(parent.id).first<{public_token:string}>();if(existing)return NextResponse.json({paymentUrl:`/order/${existing.public_token}`});}

  const serviceTier="DEEPENED" as const;const baseAmount=tierDetails[serviceTier].priceCents;
  const orderNo=`WEB${Date.now().toString(36).toUpperCase()}${random(2).toUpperCase()}`;const publicToken=random();
  let intent:{intentId:string;amountCents:number;expiresAt:string};
  try{const body=JSON.stringify({businessOrderId:orderNo,baseAmountCents:baseAmount,minDiscountCents:0,maxDiscountCents:19,ttlSeconds:1800});const response=await paymentRequest("/v1/payment-intents",{method:"POST",body});if(!response.ok)return NextResponse.json({error:"暂时无法分配付款金额，请稍后再试"},{status:503});const data=await response.json() as {intent:typeof intent};intent=data.intent;}catch{return NextResponse.json({error:"支付中心暂时不可用，请稍后再试"},{status:503});}
  let orderId:number;
  try{
    const result=await DB.prepare(`INSERT INTO orders (parent_order_id,order_no,public_token,project_type,amount_cents,payment_slot,payment_intent_id,customer_name,mobile,wechat,email,service_tier,idea,features,reference_sites,deadline,expires_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).bind(parent.id,orderNo,publicToken,parent.project_type,intent.amountCents,intent.amountCents,intent.intentId,customerName,mobile,parent.is_showcase?null:parent.wechat,email,serviceTier,`${parent.is_showcase?"基于9.9元示范订单":"基于体验订单"} ${parent.order_no} 深化原型：在已确认方向上继续制作 2–3 个关键页面。原始需求：${parent.idea}`,parent.features,parent.reference_sites,parent.deadline,intent.expiresAt).run();
    orderId=Number(result.meta.last_row_id);
  }catch{await paymentRequest(`/v1/payment-intents/${encodeURIComponent(orderNo)}/cancel`,{method:"POST",body:"{}"}).catch(()=>null);return NextResponse.json({error:"深化订单创建失败，请稍后再试"},{status:503});}
  try{
    if(parent.preview_key){
      const previous=await UPLOADS.get(parent.preview_key);
      if(previous){const key=`orders/${orderNo}/input/${random(8)}-previous-preview.html`;await UPLOADS.put(key,previous.body,{httpMetadata:{contentType:"text/html; charset=utf-8"}});await DB.prepare("INSERT INTO order_files(order_id,object_key,original_name,content_type,size_bytes) VALUES(?,?,?,?,?)").bind(orderId,key,"previous-preview.html","text/html",0).run();}
    }
  }catch{await DB.prepare("DELETE FROM orders WHERE id=?").bind(orderId).run();await paymentRequest(`/v1/payment-intents/${encodeURIComponent(orderNo)}/cancel`,{method:"POST",body:"{}"}).catch(()=>null);return NextResponse.json({error:"原型资料复制失败，请稍后再试"},{status:503});}
  const origin=process.env.APP_URL||new URL(request.url).origin;
  if(email)await orderMail(email,customerName,orderNo,`${origin}/order/${publicToken}`);
  return NextResponse.json({paymentUrl:`/order/${publicToken}`},{status:201});
}
