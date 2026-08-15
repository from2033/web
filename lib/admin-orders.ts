import { bindings,projectLabels,tierDetails,type OrderRow } from "./order-store";

export type AdminOrderListItem={orderNo:string;status:string;jobStage:string;projectType:string;serviceTier:string;customerName:string;email:string|null;amountCents:number;createdAt:string;paidAt:string|null;deliveredAt:string|null;needsAttention:boolean};
export type AdminTimelineItem={key:string;label:string;detail:string;at:string|null;state:"done"|"current"|"waiting"|"issue"};

export async function listAdminOrders(filters:{q?:string;status?:string;type?:string;page?:number}){
  const DB=bindings().DB;const q=(filters.q||"").trim();const status=(filters.status||"").trim();const type=(filters.type||"").trim();const page=Math.max(1,filters.page||1);const limit=30;const offset=(page-1)*limit;
  const rows=await DB.prepare(`SELECT order_no,status,job_stage,project_type,service_tier,customer_name,email,amount_cents,created_at,paid_at,delivered_at,payment_diagnostic_status,failure_reason
    FROM orders WHERE is_showcase=0
      AND (?='' OR order_no ILIKE '%'||?||'%' OR customer_name ILIKE '%'||?||'%' OR COALESCE(email,'') ILIKE '%'||?||'%')
      AND (?='' OR status=?) AND (?='' OR project_type=?)
    ORDER BY created_at DESC LIMIT ? OFFSET ?`).bind(q,q,q,q,status,status,type,type,limit,offset).all<Record<string,string|number|null>>();
  const total=await DB.prepare(`SELECT COUNT(*)::int count FROM orders WHERE is_showcase=0
      AND (?='' OR order_no ILIKE '%'||?||'%' OR customer_name ILIKE '%'||?||'%' OR COALESCE(email,'') ILIKE '%'||?||'%')
      AND (?='' OR status=?) AND (?='' OR project_type=?)`).bind(q,q,q,q,status,status,type,type).first<{count:number}>();
  return {items:rows.results.map((row):AdminOrderListItem=>({orderNo:String(row.order_no),status:String(row.status),jobStage:String(row.job_stage),projectType:String(row.project_type),serviceTier:String(row.service_tier),customerName:String(row.customer_name),email:row.email?String(row.email):null,amountCents:Number(row.amount_cents),createdAt:String(row.created_at),paidAt:row.paid_at?String(row.paid_at):null,deliveredAt:row.delivered_at?String(row.delivered_at):null,needsAttention:row.status==="FAILED"||row.payment_diagnostic_status==="NEEDS_ADMIN"})),total:Number(total?.count||0),page,pages:Math.max(1,Math.ceil(Number(total?.count||0)/limit))};
}

export async function getAdminOrder(orderNo:string){
  const DB=bindings().DB;const order=await DB.prepare("SELECT * FROM orders WHERE order_no=? AND is_showcase=0").bind(orderNo).first<OrderRow>();if(!order)return null;
  const [files,feedback,events]=await Promise.all([
    DB.prepare("SELECT id,original_name,content_type,size_bytes,created_at FROM order_files WHERE order_id=? ORDER BY created_at").bind(order.id).all<Record<string,string|number>>(),
    DB.prepare("SELECT id,message,created_at FROM order_feedback WHERE order_id=? ORDER BY created_at").bind(order.id).all<Record<string,string|number>>(),
    DB.prepare("SELECT event_type,label,detail,created_at FROM order_events WHERE order_id=? ORDER BY created_at").bind(order.id).all<Record<string,string>>().catch(()=>({success:true as const,results:[]})),
  ]);
  const timeline:AdminTimelineItem[]=[
    {key:"created",label:"客户提交订单",detail:`${projectLabels[order.project_type]||order.project_type} · ${tierDetails[order.service_tier||"EXPERIENCE"]?.name||order.service_tier}`,at:order.created_at,state:"done"},
    {key:"paid",label:"付款确认",detail:order.paid_at?"付款已核对，订单进入制作队列":order.payment_diagnostic_message||"等待客户完成付款",at:order.paid_at,state:order.paid_at?"done":order.payment_diagnostic_status==="NEEDS_ADMIN"?"issue":"current"},
    ...events.results.map((event,index)=>({key:`event-${index}`,label:event.label,detail:event.detail||"系统记录",at:event.created_at,state:"done" as const})),
    ...files.results.map((file)=>({key:`file-${file.id}`,label:"收到客户资料",detail:String(file.original_name),at:String(file.created_at),state:"done" as const})),
    ...feedback.results.map((item)=>({key:`feedback-${item.id}`,label:"客户提交反馈",detail:String(item.message),at:String(item.created_at),state:"done" as const})),
  ];
  if(order.preview_key)timeline.push({key:"preview",label:"方案预览已生成",detail:"预览页面和方案说明已准备完成",at:order.delivered_at||order.updated_at,state:"done"});
  if(order.decision)timeline.push({key:"decision",label:"客户已反馈方案",detail:order.decision,at:order.updated_at,state:"done"});
  timeline.push({key:"delivery",label:"最终交付",detail:order.delivered_at?"源码与交付文件已经就绪":"等待完成制作和验收",at:order.delivered_at,state:order.delivered_at?"done":order.status==="FAILED"?"issue":"waiting"});
  timeline.sort((a,b)=>a.at&&b.at?new Date(a.at).getTime()-new Date(b.at).getTime():a.at?-1:b.at?1:0);
  return {order,files:files.results,feedback:feedback.results,timeline};
}
