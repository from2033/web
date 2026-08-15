import { bindings } from "./order-store";
import { PgDatabase } from "./database";

export type DashboardRange = 7 | 30 | 90;
export type HealthItem = { name:string; status:"healthy"|"degraded"; detail:string; latencyMs:number|null };
export type Summary = {
  newOrders:number; paidOrders:number; revenueCents:number; deliveredOrders:number;
  createdPaidOrders:number; activeQueue:number; needsAttention:number;
};
export type DailyPoint = { day:string; orders:number; paid:number; revenueCents:number };
export type DistributionItem = { key:string; count:number };
export type RecentOrder = {
  orderNo:string; status:string; jobStage:string; projectType:string; serviceTier:string;
  amountCents:number; createdAt:string; paidAt:string|null;
};
export type ProjectDashboard = {
  available:boolean; summary:Summary; daily:DailyPoint[]; statuses:DistributionItem[];
  types:DistributionItem[]; recent:RecentOrder[];
};

const emptyProject = ():ProjectDashboard => ({
  available:false,
  summary:{newOrders:0,paidOrders:0,revenueCents:0,deliveredOrders:0,createdPaidOrders:0,activeQueue:0,needsAttention:0},
  daily:[],statuses:[],types:[],recent:[],
});

function sinceDate(days:DashboardRange) {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString();
}

export async function loadWebDashboard(days:DashboardRange):Promise<ProjectDashboard> {
  const DB=bindings().DB;
  const since=sinceDate(days);
  const summary=await DB.prepare(`SELECT
    COUNT(*) FILTER (WHERE is_showcase=0 AND created_at>=?)::int AS new_orders,
    COUNT(*) FILTER (WHERE is_showcase=0 AND paid_at>=?)::int AS paid_orders,
    COALESCE(SUM(amount_cents) FILTER (WHERE is_showcase=0 AND paid_at>=?),0)::bigint AS revenue_cents,
    COUNT(*) FILTER (WHERE is_showcase=0 AND delivered_at>=?)::int AS delivered_orders,
    COUNT(*) FILTER (WHERE is_showcase=0 AND created_at>=? AND paid_at IS NOT NULL)::int AS created_paid_orders,
    COUNT(*) FILTER (WHERE is_showcase=0 AND status IN ('PAID','PROCESSING'))::int AS active_queue,
    COUNT(*) FILTER (WHERE is_showcase=0 AND (status='FAILED' OR payment_diagnostic_status='NEEDS_ADMIN'))::int AS needs_attention
    FROM orders`).bind(since,since,since,since,since).first<Record<string,number|string>>();
  const daily=await DB.prepare(`WITH days AS (
      SELECT generate_series((CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Shanghai')::date-13,(CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Shanghai')::date,'1 day')::date AS day
    ), created AS (
      SELECT (created_at AT TIME ZONE 'Asia/Shanghai')::date AS day,COUNT(*)::int AS orders FROM orders
      WHERE is_showcase=0 AND created_at>=CURRENT_TIMESTAMP-interval '14 days' GROUP BY 1
    ), paid AS (
      SELECT (paid_at AT TIME ZONE 'Asia/Shanghai')::date AS day,COUNT(*)::int AS paid,COALESCE(SUM(amount_cents),0)::bigint AS revenue_cents FROM orders
      WHERE is_showcase=0 AND paid_at>=CURRENT_TIMESTAMP-interval '14 days' GROUP BY 1
    ) SELECT days.day::text,COALESCE(created.orders,0)::int AS orders,COALESCE(paid.paid,0)::int AS paid,COALESCE(paid.revenue_cents,0)::bigint AS revenue_cents
    FROM days LEFT JOIN created USING(day) LEFT JOIN paid USING(day) ORDER BY days.day`).all<Record<string,number|string>>();
  const statuses=await DB.prepare(`SELECT status AS key,COUNT(*)::int AS count FROM orders WHERE is_showcase=0 GROUP BY status ORDER BY count DESC`).all<{key:string;count:number}>();
  const types=await DB.prepare(`SELECT project_type AS key,COUNT(*)::int AS count FROM orders WHERE is_showcase=0 GROUP BY project_type ORDER BY count DESC`).all<{key:string;count:number}>();
  const recent=await DB.prepare(`SELECT order_no,status,job_stage,project_type,service_tier,amount_cents,created_at,paid_at FROM orders WHERE is_showcase=0 ORDER BY created_at DESC LIMIT 10`).all<Record<string,number|string|null>>();
  return {
    available:true,
    summary:{
      newOrders:Number(summary?.new_orders||0),paidOrders:Number(summary?.paid_orders||0),revenueCents:Number(summary?.revenue_cents||0),
      deliveredOrders:Number(summary?.delivered_orders||0),createdPaidOrders:Number(summary?.created_paid_orders||0),
      activeQueue:Number(summary?.active_queue||0),needsAttention:Number(summary?.needs_attention||0),
    },
    daily:daily.results.map((row)=>({day:String(row.day),orders:Number(row.orders),paid:Number(row.paid),revenueCents:Number(row.revenue_cents)})),
    statuses:statuses.results.map((row)=>({key:row.key,count:Number(row.count)})),
    types:types.results.map((row)=>({key:row.key,count:Number(row.count)})),
    recent:recent.results.map((row)=>({
      orderNo:String(row.order_no),status:String(row.status),jobStage:String(row.job_stage),projectType:String(row.project_type),serviceTier:String(row.service_tier),
      amountCents:Number(row.amount_cents),createdAt:String(row.created_at),paidAt:row.paid_at?String(row.paid_at):null,
    })),
  };
}

export async function loadBaoDashboard(days:DashboardRange):Promise<ProjectDashboard> {
  const connection=process.env.SHOUCHAOBAO_REPORTING_DATABASE_URL?.trim();
  if(!connection)return emptyProject();
  const DB=new PgDatabase(connection);
  const since=sinceDate(days);
  try {
    const summary=await DB.prepare(`SELECT
      COUNT(*) FILTER (WHERE created_at>=?)::int AS new_orders,
      COUNT(*) FILTER (WHERE paid_at>=?)::int AS paid_orders,
      COALESCE(SUM(amount_cents) FILTER (WHERE paid_at>=?),0)::bigint AS revenue_cents,
      COUNT(*) FILTER (WHERE delivered_at>=?)::int AS delivered_orders,
      COUNT(*) FILTER (WHERE created_at>=? AND paid_at IS NOT NULL)::int AS created_paid_orders,
      COUNT(*) FILTER (WHERE status='PAID')::int AS active_queue,
      COUNT(*) FILTER (WHERE status='EXCEPTION')::int AS needs_attention
      FROM orders`).bind(since,since,since,since,since).first<Record<string,number|string>>();
    const daily=await DB.prepare(`WITH days AS (
        SELECT generate_series((CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Shanghai')::date-13,(CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Shanghai')::date,'1 day')::date AS day
      ), created AS (
        SELECT (created_at AT TIME ZONE 'Asia/Shanghai')::date AS day,COUNT(*)::int AS orders FROM orders
        WHERE created_at>=CURRENT_TIMESTAMP-interval '14 days' GROUP BY 1
      ), paid AS (
        SELECT (paid_at AT TIME ZONE 'Asia/Shanghai')::date AS day,COUNT(*)::int AS paid,COALESCE(SUM(amount_cents),0)::bigint AS revenue_cents FROM orders
        WHERE paid_at>=CURRENT_TIMESTAMP-interval '14 days' GROUP BY 1
      ) SELECT days.day::text,COALESCE(created.orders,0)::int AS orders,COALESCE(paid.paid,0)::int AS paid,COALESCE(paid.revenue_cents,0)::bigint AS revenue_cents
      FROM days LEFT JOIN created USING(day) LEFT JOIN paid USING(day) ORDER BY days.day`).all<Record<string,number|string>>();
    const statuses=await DB.prepare(`SELECT status::text AS key,COUNT(*)::int AS count FROM orders GROUP BY status ORDER BY count DESC`).all<{key:string;count:number}>();
    const types=await DB.prepare(`SELECT kind::text AS key,COUNT(*)::int AS count FROM orders GROUP BY kind ORDER BY count DESC`).all<{key:string;count:number}>();
    const recent=await DB.prepare(`SELECT order_no,status::text AS status,status::text AS job_stage,kind::text AS project_type,kind::text AS service_tier,amount_cents,created_at,paid_at FROM orders ORDER BY created_at DESC LIMIT 10`).all<Record<string,number|string|null>>();
    return {
      available:true,
      summary:{
        newOrders:Number(summary?.new_orders||0),paidOrders:Number(summary?.paid_orders||0),revenueCents:Number(summary?.revenue_cents||0),
        deliveredOrders:Number(summary?.delivered_orders||0),createdPaidOrders:Number(summary?.created_paid_orders||0),activeQueue:Number(summary?.active_queue||0),needsAttention:Number(summary?.needs_attention||0),
      },
      daily:daily.results.map((row)=>({day:String(row.day),orders:Number(row.orders),paid:Number(row.paid),revenueCents:Number(row.revenue_cents)})),
      statuses:statuses.results.map((row)=>({key:row.key,count:Number(row.count)})),types:types.results.map((row)=>({key:row.key,count:Number(row.count)})),
      recent:recent.results.map((row)=>({orderNo:String(row.order_no),status:String(row.status),jobStage:String(row.job_stage),projectType:String(row.project_type),serviceTier:String(row.service_tier),amountCents:Number(row.amount_cents),createdAt:String(row.created_at),paidAt:row.paid_at?String(row.paid_at):null})),
    };
  } catch {
    return emptyProject();
  }
}

async function checkHealth(name:string,url:string):Promise<HealthItem>{
  const started=Date.now();
  try{
    const response=await fetch(url,{cache:"no-store",signal:AbortSignal.timeout(3500)});
    return {name,status:response.ok?"healthy":"degraded",detail:response.ok?"运行正常":`HTTP ${response.status}`,latencyMs:Date.now()-started};
  }catch{return {name,status:"degraded",detail:"连接异常",latencyMs:null};}
}

export async function loadServiceHealth(){
  return Promise.all([
    checkHealth("Web 服务","https://web.5656ai.com/api/health"),
    checkHealth("Bao 商店","https://bao.5656ai.com/api/health"),
    checkHealth("支付中心","http://47.103.52.174:4100/health"),
  ]);
}
