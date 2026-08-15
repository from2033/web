import type { Metadata } from "next";
import { bindings, ensureSchema, type OrderRow } from "@/lib/order-store";
import { verifyManualPaymentToken } from "@/lib/manual-payment";

export const metadata:Metadata={title:"人工确认付款 | 5656AI",robots:{index:false,follow:false}};

export default async function ManualPaymentPage({searchParams}:{searchParams:Promise<{token?:string;result?:string}>}){
  const {token="",result=""}=await searchParams;
  const payload=token?await verifyManualPaymentToken(token):null;
  await ensureSchema();
  const order=payload?await bindings().DB.prepare("SELECT * FROM orders WHERE id=?").bind(payload.orderId).first<OrderRow>():null;
  const valid=Boolean(payload&&order);
  const done=result==="confirmed"||result==="already_confirmed";
  return <main style={{minHeight:"100vh",display:"grid",placeItems:"center",padding:24,background:"#f4f7fb",fontFamily:'"PingFang SC","Microsoft YaHei",Arial,sans-serif',color:"#1e293b"}}>
    <section style={{width:"min(620px,100%)",padding:32,background:"#fff",border:"1px solid #dbe3ee",borderRadius:16,boxShadow:"0 18px 50px rgba(15,23,42,.08)"}}>
      <span style={{color:"#2563eb",fontSize:12,fontWeight:800,letterSpacing:".08em"}}>5656AI · PAYMENT REVIEW</span>
      <h1 style={{margin:"12px 0 8px",fontSize:30,color:"#0f172a"}}>{done?"订单已确认":valid?"人工确认付款":"确认链接无效"}</h1>
      {!valid?<p style={{color:"#64748b",lineHeight:1.8}}>链接已过期、签名无效或订单不存在，请从最新的核查失败邮件重新进入。</p>:<>
        <p style={{color:"#64748b",lineHeight:1.8}}>请在支付宝中核对下面的订单号和金额。确认确实到账后，再执行人工确认。</p>
        <dl style={{display:"grid",gridTemplateColumns:"140px 1fr",gap:1,margin:"22px 0",overflow:"hidden",border:"1px solid #e2e8f0",borderRadius:10,background:"#e2e8f0"}}>
          <dt style={{padding:12,background:"#f8fafc"}}>网站订单</dt><dd style={{margin:0,padding:12,background:"#fff",wordBreak:"break-all"}}>{order!.order_no}</dd>
          <dt style={{padding:12,background:"#f8fafc"}}>应付金额</dt><dd style={{margin:0,padding:12,background:"#fff",fontSize:22,fontWeight:800,color:"#1d4ed8"}}>¥{(order!.amount_cents/100).toFixed(2)}</dd>
          <dt style={{padding:12,background:"#f8fafc"}}>支付宝订单号</dt><dd style={{margin:0,padding:12,background:"#fff",fontFamily:"monospace",wordBreak:"break-all"}}>{payload!.tradeNo}</dd>
          <dt style={{padding:12,background:"#f8fafc"}}>当前状态</dt><dd style={{margin:0,padding:12,background:"#fff"}}>{order!.status}</dd>
        </dl>
        {done?<p style={{padding:14,background:"#ecfdf5",border:"1px solid #a7f3d0",borderRadius:9,color:"#166534"}}>付款状态已更新，订单会进入制作队列。</p>:<form method="post" action="/api/internal/manual-payment/confirm">
          <input type="hidden" name="token" value={token}/>
          <button type="submit" style={{width:"100%",padding:"14px 20px",border:0,borderRadius:9,background:"#b45309",color:"#fff",fontSize:15,fontWeight:800,cursor:"pointer"}}>我已在支付宝确认到账，放行此订单</button>
          <p style={{margin:"12px 0 0",color:"#92400e",fontSize:12,textAlign:"center"}}>此操作会直接把订单标记为已付款，请只在确认到账后使用。</p>
        </form>}
      </>}
    </section>
  </main>;
}
