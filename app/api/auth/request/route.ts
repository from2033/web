import { NextResponse } from "next/server";
import { bindings,ensureSchema } from "@/lib/order-store";
import { createEmailToken } from "@/lib/email-auth";
import { sendMail } from "@/lib/mail";

export async function POST(request:Request){
  await ensureSchema();const body=await request.json().catch(()=>({})) as {email?:unknown};const email=String(body.email||"").trim().toLowerCase();
  const generic={ok:true,message:"如果该邮箱有订单，登录邮件会在几分钟内到达。"};if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return NextResponse.json(generic);
  const DB=bindings().DB;const order=await DB.prepare("SELECT id FROM orders WHERE email=? LIMIT 1").bind(email).first();if(!order)return NextResponse.json(generic);
  const recent=await DB.prepare("SELECT last_sent_at FROM email_login_requests WHERE email=?").bind(email).first<{last_sent_at:string}>();if(recent&&Date.now()-new Date(recent.last_sent_at).getTime()<60_000)return NextResponse.json(generic);
  const token=await createEmailToken(email,"magic",30*60);const origin=process.env.APP_URL||new URL(request.url).origin;const url=`${origin}/api/auth/magic?token=${encodeURIComponent(token)}`;
  const sent=await sendMail({to:email,subject:"登录 5656AI，查看你的订单",text:`点击此链接登录并查看订单（30 分钟内有效）：${url}`,html:`<div style="font:14px/1.8 Arial;color:#334155;max-width:600px"><h2 style="color:#0f172a">查看你的订单</h2><p>点击下面按钮即可登录，无需密码。链接 30 分钟内有效。</p><p><a href="${url}" style="display:inline-block;padding:12px 20px;background:#2563eb;color:#fff;text-decoration:none;border-radius:8px">一键登录查看订单</a></p><p style="color:#64748b">如果不是你本人操作，可以忽略这封邮件。</p></div>`});if(sent)await DB.prepare("INSERT INTO email_login_requests(email,last_sent_at) VALUES(?,CURRENT_TIMESTAMP) ON CONFLICT(email) DO UPDATE SET last_sent_at=CURRENT_TIMESTAMP").bind(email).run();return NextResponse.json(generic);
}
