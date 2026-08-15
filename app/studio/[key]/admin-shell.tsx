import Link from "next/link";

export function AdminShell({base,active,children}:{base:string;active:"home"|"orders"|"work"|"system";children:React.ReactNode}){
  return <main className="wa-shell"><aside className="wa-sidebar"><Link className="wa-brand" href={base}><b>5656<span>AI</span></b><small>网站业务后台</small></Link><nav><Link className={active==="home"?"active":""} href={base}><i>⌂</i><span>经营首页</span></Link><Link className={active==="orders"?"active":""} href={`${base}/orders`}><i>□</i><span>全部订单</span></Link><Link className={active==="work"?"active":""} href={`${base}/orders?status=PAID`}><i>↗</i><span>待办工作</span></Link><Link className={active==="system"?"active":""} href={`${base}#system`}><i>◌</i><span>服务状态</span></Link></nav><div className="wa-side-bottom"><Link href="/">返回网站</Link><form action="/api/auth/logout" method="post"><button>退出登录</button></form></div></aside><section className="wa-content">{children}</section></main>;
}
