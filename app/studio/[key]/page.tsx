import Link from "next/link";
import { getOperationsSession } from "@/lib/admin-auth";
import { requireOperationsAdminPath } from "@/lib/admin-route";
import { loadWebDashboard } from "@/lib/operations-dashboard";
import { listAdminOrders } from "@/lib/admin-orders";
import { OperationsLoginForm } from "@/app/admin/operations/login-form";
import { AdminShell } from "./admin-shell";

export const dynamic="force-dynamic";
const money=(n:number)=>`¥${(n/100).toFixed(2)}`;
const dt=(s:string)=>new Intl.DateTimeFormat("zh-CN",{timeZone:"Asia/Shanghai",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hour12:false}).format(new Date(s));

export default async function Page({params}:{params:Promise<{key:string}>}) {
  const base=requireOperationsAdminPath((await params).key);
  const session=await getOperationsSession();
  if(!session.authorized)return <main className="wa-login"><section><span className="wa-kicker">5656AI · WEBSITE OPERATIONS</span><h1>网站业务后台</h1><p>订单、制作进度与交付记录集中管理。使用管理员邮箱获取免密登录链接。</p>{session.authenticated?<form action="/api/auth/logout" method="post"><button className="wa-primary">退出当前账号</button></form>:<OperationsLoginForm/>}<Link href="/">返回网站首页</Link></section></main>;

  const [dashboard,recent]=await Promise.all([loadWebDashboard(30),listAdminOrders({page:1})]);
  const conversion=dashboard.summary.newOrders?dashboard.summary.createdPaidOrders/dashboard.summary.newOrders*100:0;
  const pending=dashboard.statuses.find(x=>x.key==="PENDING")?.count||0;
  return <AdminShell base={base} active="home">
    <header className="wa-page-head"><div><span className="wa-kicker">WEBSITE BUSINESS</span><h1>经营首页</h1><p>只统计网站开发业务，不与手抄报商城混在一起。</p></div><Link className="wa-primary" href={`${base}/orders`}>查看全部订单 <b>→</b></Link></header>
    <section className="wa-metrics"><article><span>近30天实收</span><strong>{money(dashboard.summary.revenueCents)}</strong><small>{dashboard.summary.paidOrders} 笔付款</small></article><article><span>新增订单</span><strong>{dashboard.summary.newOrders}</strong><small>真实客户订单</small></article><article><span>付款转化</span><strong>{conversion.toFixed(1)}%</strong><small>同期创建订单</small></article><article><span>当前待办</span><strong>{dashboard.summary.activeQueue}</strong><small>{dashboard.summary.needsAttention} 个异常需关注</small></article></section>
    <section className="wa-card wa-focus-card"><div className="wa-card-head"><div><span>ACTION REQUIRED</span><h2>需要你处理</h2></div><small>{dashboard.summary.activeQueue+dashboard.summary.needsAttention?"按优先级检查订单":"当前没有必须人工处理的异常"}</small></div><div className="wa-todos"><Link href={`${base}/orders?status=FAILED`}><b>{dashboard.summary.needsAttention}</b><span>失败或需要人工核查</span><em>处理 →</em></Link><Link href={`${base}/orders?status=PAID`}><b>{dashboard.summary.activeQueue}</b><span>已付款，等待制作或正在制作</span><em>查看 →</em></Link><Link href={`${base}/orders?status=PENDING`}><b>{pending}</b><span>尚未完成付款，仅供观察</span><em>查看 →</em></Link></div></section>
    <section className="wa-card wa-orders-card"><div className="wa-card-head"><div><span>RECENT ORDERS</span><h2>最近订单</h2></div><Link href={`${base}/orders`}>完整列表 →</Link></div><div className="wa-table-wrap"><table><thead><tr><th>订单</th><th>客户</th><th>业务类型</th><th>状态</th><th>金额</th><th>创建时间</th><th/></tr></thead><tbody>{recent.items.slice(0,8).map(o=><tr key={o.orderNo}><td><b>{o.orderNo}</b></td><td>{o.customerName}</td><td>{o.projectType}</td><td><span className={`wa-status ${o.needsAttention?"issue":""}`}>{o.status}</span></td><td>{money(o.amountCents)}</td><td>{dt(o.createdAt)}</td><td><Link href={`${base}/orders/${encodeURIComponent(o.orderNo)}`}>查看 →</Link></td></tr>)}</tbody></table></div></section>
  </AdminShell>;
}
