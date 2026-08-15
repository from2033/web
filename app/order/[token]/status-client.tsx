"use client";
/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { adaptiveFetch } from "@/lib/adaptive-captcha-client";

type Proposal = {
  summary: string;
  audience: string;
  pages: string[];
  features: string[];
  techPlan: string;
  milestones: { name: string; hours: string }[];
  hours: { min: number; max: number };
  price: { min: number; max: number };
  assumptions: string[];
  qa?: string[];
  workCompleted?: { title: string; detail: string }[];
  quoteItems?: {
    name: string;
    scope: string;
    hours: { min: number; max: number };
    price: { min: number; max: number };
  }[];
};
type Order = {
  orderNo: string;
  status:
    | "PENDING"
    | "CONFIRMING"
    | "PAID"
    | "PROCESSING"
    | "PROPOSAL_READY"
    | "EXPIRED"
    | "FAILED";
  jobStage: string;
  projectType: string;
  amountCents: number;
  customerName: string;
  idea: string;
  features: string;
  deadline: string;
  notificationEmail: string;
  createdAt: string;
  expiresAt: string;
  paidAt: string | null;
  fileCount: number;
  failureReason: string | null;
  previewUrl: string | null;
  downloadUrl: string | null;
  serviceTier: string;
  serviceTierName: string;
  proposal: Proposal | null;
  decision: string | null;
  contactRequested: boolean;
  paymentConfigured: boolean;
  isShowcase: boolean;
  showcaseTitle: string | null;
  showcaseCategory: string | null;
  showcaseSummary: string | null;
  manualPaymentReview: {
    status: "WAITING" | "CHECKING" | "RETRYING" | "NEEDS_ADMIN";
    message: string;
    updatedAt: string | null;
  } | null;
};
const stageCopy: Record<string, string> = {
  AWAITING_PAYMENT: "等待付款",
  QUEUED: "等待领取",
  UNDERSTANDING: "理解需求",
  PROTOTYPING: "制作页面",
  PLANNING: "规划与报价",
  VALIDATING: "质量检查",
  PROPOSAL_READY: "方案已完成",
  FAILED: "人工处理",
};
const productionStages = ["理解需求", "页面原型", "功能规划", "工时与报价"];
const stageProgress: Record<string, number> = {
  QUEUED: 0,
  UNDERSTANDING: 0,
  PROTOTYPING: 1,
  PLANNING: 2,
  VALIDATING: 3,
  PROPOSAL_READY: 4,
};

export function OrderStatus({
  token,
  qrImageUrl,
}: {
  token: string;
  qrImageUrl: string;
}) {
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tradeNo, setTradeNo] = useState("");
  const [checking, setChecking] = useState(false);
  const [accepting, setAccepting] = useState(false);
  const [message, setMessage] = useState("");
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [sendingFeedback, setSendingFeedback] = useState(false);
  const [now, setNow] = useState(0);

  const refresh = useCallback(async () => {
    try {
      const response = await fetch(`/api/orders/${token}/status`, {
        cache: "no-store",
      });
      const result = (await response.json()) as Order & { error?: string };
      if (!response.ok) throw new Error(result.error || "订单读取失败");
      setOrder(result);
      setError("");
    } catch (next) {
      setError(next instanceof Error ? next.message : "订单读取失败");
    } finally {
      setLoading(false);
    }
  }, [token]);
  useEffect(() => {
    const first = setTimeout(() => void refresh(), 0);
    const timer = setInterval(() => {
      if (!document.hidden) void refresh();
    }, 5000);
    const clock = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
      clearInterval(clock);
    };
  }, [refresh]);

  const remaining = useMemo(
    () =>
      order && now ? Math.max(0, new Date(order.expiresAt).getTime() - now) : 0,
    [order, now],
  );
  const countdown = now
    ? `${String(Math.floor(remaining / 60000)).padStart(2, "0")}:${String(Math.floor((remaining % 60000) / 1000)).padStart(2, "0")}`
    : "--:--";

  async function verify(event: React.FormEvent) {
    event.preventDefault();
    setChecking(true);
    setError("");
    try {
      const response = await adaptiveFetch(`/api/orders/${token}/trade-no`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ tradeNo }),
      });
      const result = (await response.json()) as { error?: string; message?: string };
      if (!response.ok) throw new Error(result.error || "核对失败");
      if(result.message)setMessage(result.message);
      await refresh();
    } catch (next) {
      setError(next instanceof Error ? next.message : "核对失败");
    } finally {
      setChecking(false);
    }
  }
  async function accept(mobile:string) {
    setAccepting(true);
    setError("");
    try {
      const response = await fetch(`/api/orders/${token}/accept`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({mobile}),
      });
      const result = (await response.json()) as {
        error?: string;
        message?: string;
      };
      if (!response.ok) throw new Error(result.error || "提交失败");
      setMessage(result.message || "已提交");
      await refresh();
      return true;
    } catch (next) {
      setError(next instanceof Error ? next.message : "提交失败");
      return false;
    } finally {
      setAccepting(false);
    }
  }
  async function sendFeedback(event: React.FormEvent) {
    event.preventDefault();
    setSendingFeedback(true);
    setError("");
    try {
      const response = await fetch(`/api/orders/${token}/feedback`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ message: feedback }),
      });
      const result = (await response.json()) as {
        error?: string;
        message?: string;
      };
      if (!response.ok) throw new Error(result.error || "提交失败");
      setMessage(result.message || "免费微调已提交");
      setFeedbackOpen(false);
      await refresh();
    } catch (next) {
      setError(next instanceof Error ? next.message : "提交失败");
    } finally {
      setSendingFeedback(false);
    }
  }
  if (loading)
    return (
      <main className="order-v2">
        <div className="order-v2-loading">
          <span />
          <b>正在读取体验订单</b>
          <small>请稍候，我们正在连接订单服务</small>
        </div>
      </main>
    );
  if (!order)
    return (
      <main className="order-v2">
        <div className="order-v2-empty">
          <div>!</div>
          <h1>暂时无法读取订单</h1>
          <p>{error}</p>
          <Link href="/">返回首页</Link>
        </div>
      </main>
    );

  return (
    <main className="order-v2">
      <OrderHeader orderNo={order.orderNo} />
      <div className="order-v2-shell">
        {!order.paymentConfigured && (
          <div className="order-v2-notice">
            <b>本地预览模式</b>
            <span>尚未连接支付中心，不会发生真实扣款。</span>
          </div>
        )}
        {order.isShowcase&&<section className="showcase-order-banner"><div><span>完整页面示范订单 · 公开演示</span><h1>{order.showcaseTitle}</h1><p>{order.showcaseSummary}</p></div><Link href="/">选择首页方案 <b>→</b></Link></section>}
        {!order.isShowcase&&<OrderStepper status={order.status} />}
        {!order.isShowcase&&["TASTER","STANDARD","EXPERIENCE"].includes(order.serviceTier) && <ExperienceBoundary tier={order.serviceTier} />}
        {order.manualPaymentReview && <PaymentDiagnosticBanner review={order.manualPaymentReview} />}

        {order.status === "PENDING" && (
          <PaymentView
            order={order}
            qrImageUrl={qrImageUrl}
            countdown={countdown}
            tradeNo={tradeNo}
            setTradeNo={setTradeNo}
            checking={checking}
            verify={verify}
          />
        )}
        {order.status === "CONFIRMING" && (
          <ConfirmingView
            order={order}
            tradeNo={tradeNo}
            setTradeNo={setTradeNo}
            checking={checking}
            verify={verify}
          />
        )}
        {order.status === "EXPIRED" && !order.manualPaymentReview && (
          <TerminalView
            kind="expired"
            title="本次付款链接已过期"
            copy="为了避免把付款认错到其他订单，本订单已停止收款。你可以返回首页重新提交，刚才的需求可以直接复制使用。"
            action="重新创建体验订单"
          />
        )}
        {order.status === "FAILED" && (
          <TerminalView
            kind="failed"
            title="本次方案转入人工处理"
            copy={
              order.failureReason ||
              "自动制作没有通过质量检查，技术人员会进一步确认。你的需求和已付款记录不会丢失。"
            }
            action="返回首页"
          />
        )}
        {["PAID", "PROCESSING"].includes(order.status) && (
          <ProcessingView order={order} />
        )}
        {order.status === "PROPOSAL_READY" && order.proposal && (
          <ProposalView
            order={order}
            accepting={accepting}
            accept={accept}
            feedbackOpen={feedbackOpen}
            setFeedbackOpen={setFeedbackOpen}
            feedback={feedback}
            setFeedback={setFeedback}
            sendingFeedback={sendingFeedback}
            sendFeedback={sendFeedback}
          />
        )}
        {order.status === "PROPOSAL_READY" && order.downloadUrl && (
          <div className="source-download">
            <div><b>成品方案和对应源码已准备好</b><span>下载内容覆盖本套餐包含的全部首页或核心工作台方案，不是完整网站或业务系统的全部源码。</span></div>
            <a href={order.downloadUrl}>下载交付文件 <b>↓</b></a>
          </div>
        )}
        {order.status === "PROPOSAL_READY" && order.isShowcase && (
          <div className="source-download showcase-locked">
            <div><b>示范订单的交付文件仅供查看</b><span>你自己的体验订单完成后，可以下载本套餐全部首页或核心工作台方案的对应前端源码。</span></div>
            <span className="locked-action">示范订单不能下载</span>
          </div>
        )}
        {message && (
          <div className="order-v2-success">
            <b>✓</b>
            <span>{message}</span>
          </div>
        )}
        {error && (
          <div className="order-v2-error" role="alert">
            {error}
          </div>
        )}
      </div>
    </main>
  );
}

function PaymentDiagnosticBanner({review}:{review:NonNullable<Order["manualPaymentReview"]>}) {
  const checking=["WAITING","CHECKING","RETRYING"].includes(review.status);
  const hour=Number(new Intl.DateTimeFormat("zh-CN",{timeZone:"Asia/Shanghai",hour:"2-digit",hour12:false}).format(new Date()));
  const adminTiming=hour>=22?"现在是深夜，管理员可能正在休息；若自动修复未成功，预计明天白天优先处理。":hour<8?"现在是较早时段；若自动修复未成功，管理员会在今天白天优先处理。":"管理员已经收到通知，会尽快处理。";
  return <section style={{margin:"0 0 20px",padding:"18px 20px",borderRadius:14,border:`1px solid ${checking?"#93c5fd":"#fbbf24"}`,background:checking?"#eff6ff":"#fffbeb",color:"#334155"}}>
    <b style={{display:"block",fontSize:17,color:checking?"#1d4ed8":"#92400e"}}>{checking?"正在诊断支付服务":"已通知系统管理员"}</b>
    <p style={{margin:"8px 0 0",lineHeight:1.7}}>{review.message|| (checking?"系统已收到你填写的支付宝订单号，正在检查并尝试恢复。":"自动修复暂未成功。")}</p>
    <p style={{margin:"6px 0 0",lineHeight:1.7}}>{checking?"请勿重复付款；服务恢复后，系统会使用你提交的支付宝订单号再次核对，即使原订单已过期也可以恢复。":adminTiming}</p>
  </section>;
}

function OrderHeader({ orderNo }: { orderNo: string }) {
  return (
    <header className="order-v2-header">
      <Link className="order-v2-brand" href="/">
        <span className="order-brand-symbol">56<small>AI</small></span>
        <span className="order-brand-name">5656AI<small>网站与系统定制</small></span>
      </Link>
      <div>
        <span>订单号</span>
        <b>{orderNo}</b>
      </div>
      <Link className="order-v2-back" href="/account">
        我的订单
      </Link>
      <Link className="order-v2-back" href="/">
        返回首页
      </Link>
    </header>
  );
}

function OrderStepper({ status }: { status: Order["status"] }) {
  const current =
    status === "PENDING" || status === "CONFIRMING" || status === "EXPIRED"
      ? 1
      : status === "PAID" || status === "PROCESSING"
        ? 2
        : 3;
  return (
    <nav className="order-v2-stepper" aria-label="订单进度">
      {[
        ["1", "提交需求"],
        ["2", "确认付款"],
        ["3", "制作方案"],
        ["4", "查看结果"],
      ].map(([number, label], index) => {
        const step = index;
        const state =
          step < current ? "done" : step === current ? "active" : "";
        return (
          <div className={state} key={number}>
            <b>{state === "done" ? "✓" : number}</b>
            <span>{label}</span>
          </div>
        );
      })}
    </nav>
  );
}

function ExperienceBoundary({tier}:{tier:string}) {
  const versionCount=tier==="TASTER"?1:tier==="STANDARD"?2:3;
  return (
    <section className="experience-boundary" aria-label="体验交付说明">
      <div className="experience-copy"><span>{tier==="TASTER"?"单方案体验 · 1 套首页":tier==="STANDARD"?"双方案对比 · 2 套首页":"三方案优选 · 3 套首页"}</span><h2>同一个需求，一次看 {versionCount} 套成品方向</h2><p>每套都是可直接浏览的首页；系统类项目则制作核心工作台。不同方案不是简单换颜色，并包含可下载的对应前端源码。</p></div>
      <div className="experience-facts"><div><b>{versionCount} 套</b><span>成品方案</span></div><div><b>{versionCount} 份</b><span>对应源码</span></div><div><b>真差异</b><span>不只换色</span></div></div>
    </section>
  );
}

function PaymentView({
  order,
  qrImageUrl,
  countdown,
  tradeNo,
  setTradeNo,
  checking,
  verify,
}: {
  order: Order;
  qrImageUrl: string;
  countdown: string;
  tradeNo: string;
  setTradeNo: (value: string) => void;
  checking: boolean;
  verify: (event: React.FormEvent) => void;
}) {
  const homepagePlan=["TASTER","STANDARD","EXPERIENCE"].includes(order.serviceTier);
  const planCount=order.serviceTier==="TASTER"?1:order.serviceTier==="STANDARD"?2:3;
  const [amountRevealed,setAmountRevealed]=useState(!homepagePlan);
  useEffect(()=>{
    if(!homepagePlan)return;
    const timer=window.setTimeout(()=>setAmountRevealed(true),900);
    return()=>window.clearTimeout(timer);
  },[order.orderNo,homepagePlan]);
  return (
    <div className="order-v2-grid">
      <section className="order-v2-card payment-card">
        <div className="order-v2-card-head">
          <span>支付宝付款</span>
          <small>本订单金额将在倒计时结束后失效</small>
        </div>
        <div className="payment-focus">
          <div className={`payment-price${homepagePlan?" homepage-payment":""}${amountRevealed?" revealed":" pending-amount"}`}>
            {homepagePlan&&<div className="payment-plan-mark" aria-hidden="true"><b>{planCount}</b><span>套首页</span></div>}
            <small>{amountRevealed?"请在支付宝输入以下金额":"正在分配本单专属尾数…"}</small>
            <b aria-live="polite">{amountRevealed?`¥${(order.amountCents / 100).toFixed(2)}`:"请稍候"}</b>
            <strong>{amountRevealed?"本订单唯一应付金额":"每一单都有专属尾数"}</strong>
            <span>{amountRevealed?"请按此金额原样支付，不要四舍五入或自行改动":"套餐已选定，系统只随机分配用于自动核账的几分钱尾数"}</span>
          </div>
          <div className="payment-timer">
            <small>剩余时间</small>
            <b>{countdown}</b>
          </div>
        </div>
        {order.paymentConfigured && qrImageUrl ? (
          <div className="payment-qr-wrap">
            <img className="payment-qr" src={qrImageUrl} alt="支付宝收款二维码" />
            <span className="payment-qr-logo" aria-hidden="true"><b>56</b><i>AI</i></span>
          </div>
        ) : (
          <div className="payment-qr empty">
            <b>支付宝</b>
            <span>收款码尚未配置</span>
          </div>
        )}
        <div className="payment-exact-warning">
          <b>金额必须完全一致</b>
          <span>
            系统通过本订单的专属金额自动识别付款。请支付
            <strong> ¥{(order.amountCents / 100).toFixed(2)} </strong>
            ，少付或多付都无法自动确认。
          </span>
        </div>
        <div className="payment-auto-tip"><b>付款后不用操作</b><span>系统会自动核对，通常 1 分钟内确认订单并进入制作流程；请勿重复付款。</span></div>
        <ol className="payment-steps">
          <li>
            <b>1</b>
            <span>打开支付宝扫描二维码</span>
          </li>
          <li>
            <b>2</b>
            <span>输入并支付页面显示的精确金额</span>
          </li>
          <li>
            <b>3</b>
            <span>本页自动确认，请勿重复付款</span>
          </li>
        </ol>
        <TradeForm
          tradeNo={tradeNo}
          setTradeNo={setTradeNo}
          checking={checking}
          verify={verify}
        />
      </section>
      <OrderBrief order={order} />
    </div>
  );
}

function ConfirmingView({
  order,
  tradeNo,
  setTradeNo,
  checking,
  verify,
}: {
  order: Order;
  tradeNo: string;
  setTradeNo: (value: string) => void;
  checking: boolean;
  verify: (event: React.FormEvent) => void;
}) {
  return (
    <div className="order-v2-grid">
      <section className="order-v2-card confirming-card">
        <div className="state-icon checking">
          <i />
          <span>✓</span>
        </div>
        <span className="state-kicker">PAYMENT CHECK</span>
        <h1>正在核对付款</h1>
        <p>
          系统正在与支付中心确认本订单的收款记录。此时不再显示付款二维码，避免重复支付。
        </p>
        <div className="state-callout">
          <b>请不要再次付款</b>
          <span>通常会在几分钟内自动完成，本页每 5 秒刷新一次。</span>
        </div>
        <TradeForm
          tradeNo={tradeNo}
          setTradeNo={setTradeNo}
          checking={checking}
          verify={verify}
        />
      </section>
      <OrderBrief order={order} />
    </div>
  );
}

function TradeForm({
  tradeNo,
  setTradeNo,
  checking,
  verify,
}: {
  tradeNo: string;
  setTradeNo: (value: string) => void;
  checking: boolean;
  verify: (event: React.FormEvent) => void;
}) {
  return (
    <form onSubmit={verify} className="order-v2-trade">
      <label>超过 1 分钟仍未确认？可提交支付宝订单号人工核对</label>
      <AlipayTradeGuide />
      <div className="trade-input-row">
        <input
          value={tradeNo}
          onChange={(event) => setTradeNo(event.target.value)}
          minLength={6}
          required
          placeholder="粘贴完整订单号，不是商家订单号"
        />
        <button disabled={checking}>{checking ? "核对中…" : "提交核对"}</button>
      </div>
    </form>
  );
}

function AlipayTradeGuide() {
  return (
    <details className="alipay-trade-guide">
      <summary>
        <span>支付宝订单号在哪里找？</span>
        <b>查看步骤 ＋</b>
      </summary>
      <div className="alipay-guide-body">
        <ol>
          <li><b>1</b><span>打开支付宝，进入「我的」</span></li>
          <li><b>2</b><span>点击「账单」，找到本次付款</span></li>
          <li><b>3</b><span>进入「账单详情」，复制「订单号」完整号码</span></li>
        </ol>
        <div className="alipay-guide-demo" aria-label="支付宝账单详情示意">
          <div><span>商家订单号</span><del>5656AI…</del><small>不要填写</small></div>
          <div><span>订单号</span><strong>20260723…完整号码</strong><b>复制这一项</b></div>
        </div>
        <p>请复制「订单号」这一行的完整号码，不要填写商家订单号，也不要只填后几位。</p>
      </div>
    </details>
  );
}

function ProcessingView({ order }: { order: Order }) {
  const progress = stageProgress[order.jobStage] ?? 0;
  return (
    <div className="order-v2-grid">
      <section className="order-v2-card production-card">
        <div className="production-heading">
          <div>
            <span className="state-kicker">IN PROGRESS</span>
            <h1>
              {order.status === "PAID" ? "已进入制作队列" : "正在理解和制作"}
            </h1>
            <p>
              {order.status === "PAID"
                ? "付款已确认，制作助手会领取需求并开始生成页面方案。"
                : "需求已经被领取，当前进度会自动更新。你可以关闭页面稍后再回来。"}
            </p>
          </div>
          <div className="production-status">
            <span>当前阶段</span>
            <b>{stageCopy[order.jobStage] || order.jobStage}</b>
          </div>
        </div>
        <div className="production-track">
          {productionStages.map((item, index) => (
            <div
              className={
                index < progress ? "done" : index === progress ? "active" : ""
              }
              key={item}
            >
              <i>{index < progress ? "✓" : index + 1}</i>
              <b>{item}</b>
              <span>
                {index < progress
                  ? "已完成"
                  : index === progress
                    ? "进行中"
                    : "等待中"}
              </span>
            </div>
          ))}
        </div>
        <div className="production-note">
          <span className="pulse" />
          <div>
            <b>页面会自动更新</b>
            <p>无需一直停留在这里，保存好订单链接即可随时查看。订单链接已经发送到下单邮箱{order.notificationEmail?`（${order.notificationEmail}）`:""}。</p>
          </div>
        </div>
      </section>
      <OrderBrief order={order} />
    </div>
  );
}

function ProposalView({
  order,
  accepting,
  accept,
  feedbackOpen,
  setFeedbackOpen,
  feedback,
  setFeedback,
  sendingFeedback,
  sendFeedback,
}: {
  order: Order;
  accepting: boolean;
  feedbackOpen: boolean;
  setFeedbackOpen: (value: boolean) => void;
  feedback: string;
  setFeedback: (value: string) => void;
  sendingFeedback: boolean;
  sendFeedback: (event: React.FormEvent) => void;
  accept: (mobile:string) => Promise<boolean>;
}) {
  const proposal = order.proposal!;
  const [downloadNotice,setDownloadNotice]=useState(false);
  const [contactOpen,setContactOpen]=useState(false);
  const [contactMobile,setContactMobile]=useState("");
  const [qqCopied,setQqCopied]=useState(false);
  const isDeepened = order.serviceTier === "DEEPENED";
  const isHomepagePlan = ["TASTER","STANDARD","EXPERIENCE"].includes(order.serviceTier);
  const completedWork = proposal.workCompleted?.length
    ? proposal.workCompleted
    : proposal.pages.map((page) => ({ title: page, detail: "已在体验方向上补充为可查看的关键页面或流程。" }));
  const quoteItems = proposal.quoteItems?.length
    ? proposal.quoteItems
    : deriveQuoteItems(proposal);
  return (
    <>
      <section className="result-hero">
        <div>
          <span>{order.isShowcase?"示范交付已完成":"成品页面已准备好"}</span>
          <h1>
            我们先把你的想法，
            <br />
            做成了可以比较的页面方案。
          </h1>
          <p>
            这些首页或核心工作台方案用于比较视觉与内容方向；下方规划与报价会在正式合作前由技术负责人再次审核。
          </p>
        </div>
        <div className="result-badge">
          <b>✓</b>
          <span>
            成品页面
            <br />
            <small>已通过基础检查</small>
          </span>
        </div>
      </section>
      {order.isShowcase&&<section className="showcase-original-request">
        <header><div><span>客户提交内容</span><h2>这份示范订单的原始需求</h2></div><p>以下内容模拟客户下单时填写的信息，用于对照页面交付前后发生了什么。</p></header>
        <div className="showcase-request-meta"><span><small>项目类型</small><b>{order.projectType}</b></span><span><small>体验套餐</small><b>{order.serviceTierName}</b></span><span><small>期望时间</small><b>{order.deadline}</b></span></div>
        <div className="showcase-request-copy"><article><small>想法描述</small><p>{order.idea}</p></article>{order.features&&<article><small>希望包含的功能</small><p>{order.features}</p></article>}</div>
      </section>}
      <section className="prototype-card">
        <div className="prototype-toolbar">
          <div>
            <span>成品页面</span>
            <h2>比较我们完成的首页或核心工作台方案</h2>
          </div>
          <div className="prototype-actions">
            <a href={order.previewUrl || "#"} target="_blank" rel="noreferrer">全屏打开 <b>↗</b></a>
            {order.isShowcase?<button className="download demo-download" type="button" onClick={()=>setDownloadNotice(true)}>下载源码 <b>↓</b></button>:order.downloadUrl?<a className="download" href={order.downloadUrl}>下载源码 <b>↓</b></a>:null}
          </div>
        </div>
        {downloadNotice&&<div className="showcase-download-notice" role="status"><b>示范订单不能下载</b><span>这里展示的是公开示例。你自己的体验订单完成后，可下载所选套餐全部页面方案的对应前端源码。</span><button type="button" onClick={()=>setDownloadNotice(false)} aria-label="关闭提示">×</button></div>}
        <iframe
          src={order.previewUrl || ""}
          title="为本订单制作的首页或核心工作台方案"
          sandbox="allow-scripts"
        />
      </section>
      {isDeepened && (
        <section className="deepened-delivery">
          <header>
            <div><span>29 元深化交付说明</span><h2>相比首页方案体验订单，这次具体多做了什么</h2></div>
            <p>这里列的是本次已经完成的深化工作，不等同于后续正式开发范围。</p>
          </header>
          <div className="deepened-work-grid">
            {completedWork.map((item, index) => (
              <article key={`${item.title}-${index}`}><i>{String(index + 1).padStart(2, "0")}</i><div><h3>{item.title}</h3><p>{item.detail}</p></div></article>
            ))}
          </div>
        </section>
      )}
      <div className="proposal-v2-layout">
        <section className="proposal-v2-main">
          <div className="proposal-summary">
            <span>项目理解</span>
            <h2>{proposal.summary}</h2>
            <p>
              <b>目标用户</b>
              {proposal.audience}
            </p>
          </div>
          <div className="proposal-v2-columns">
            <InfoList title="建议页面" items={proposal.pages} />
            <InfoList title="核心功能" items={proposal.features} />
          </div>
          <div className="proposal-tech">
            <span>实现建议</span>
            <h3>技术方案</h3>
            <p>{proposal.techPlan}</p>
          </div>
          <div className="proposal-milestones">
            <span>开发拆分</span>
            <h3>阶段与预计工时</h3>
            {proposal.milestones.map((item, index) => (
              <div key={`${item.name}-${index}`}>
                <i>{String(index + 1).padStart(2, "0")}</i>
                <b>{item.name}</b>
                <span>{item.hours}</span>
              </div>
            ))}
          </div>
          <div className="quote-breakdown">
            <span>整体报价明细</span>
            <h3>正式开发的钱主要花在哪里</h3>
            <div className="quote-table-wrap">
              <table>
                <thead><tr><th>工作模块</th><th>包含内容</th><th>工时</th><th>参考小计</th></tr></thead>
                <tbody>{quoteItems.map((item, index) => (
                  <tr key={`${item.name}-${index}`}>
                    <td><b>{item.name}</b></td><td>{item.scope}</td>
                    <td>{item.hours.min}–{item.hours.max} 小时</td>
                    <td>¥{item.price.min.toLocaleString()}–{item.price.max.toLocaleString()}</td>
                  </tr>
                ))}</tbody>
                <tfoot><tr><td colSpan={2}>当前需求的初步合计</td><td>{proposal.hours.min}–{proposal.hours.max} 小时</td><td>¥{proposal.price.min.toLocaleString()}–{proposal.price.max.toLocaleString()}</td></tr></tfoot>
              </table>
            </div>
            <p>明细用于解释估算构成；正式合作前会确认素材、接口、部署和验收边界，再给出最终报价。</p>
          </div>
          <div className="proposal-assumptions">
            <span>报价说明</span>
            <h3>本次估算成立的前提</h3>
            <ul>
              {proposal.assumptions.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
          {proposal.qa && proposal.qa.length > 0 && (
            <div className="proposal-qa">
              <span>后续验收重点</span>
              <div>
                {proposal.qa.map((item) => (
                  <p key={item}>✓ {item}</p>
                ))}
              </div>
            </div>
          )}
        </section>
        <aside className="quote-v2">
          <span>初步开发评估</span>
          <div>
            <small>预计工时</small>
            <b>
              {proposal.hours.min}–{proposal.hours.max}
              <em>小时</em>
            </b>
          </div>
          <div>
            <small>参考价格区间</small>
            <b>
              ¥{proposal.price.min.toLocaleString()}–
              {proposal.price.max.toLocaleString()}
            </b>
          </div>
          <p>
            这是基于当前信息的初步估算。确认需求边界和第三方服务后，再形成正式报价。
          </p>
          <div className="quote-reviewed"><b>技术人员复核</b><span>正式合作前再次确认范围、风险和报价</span></div>
        </aside>
      </div>
      <section className="next-step-panel">
        <header><div><span>准备正式落地</span><h2>{order.isShowcase?"这个方向适合你？直接和技术人员聊聊。":isHomepagePlan?"不同首页方向已经摆在一起，选定后直接沟通正式开发。":"喜欢这个方向，可以直接沟通后续开发。"}</h2></div><p>技术负责人会结合你的实际需求确认功能边界、工期、部署方式和正式报价。</p></header>
        <div className={`next-step-grid${order.isShowcase||isHomepagePlan?" contact-focused":""}`}>
          {!order.isShowcase&&!isHomepagePlan&&<article className="free-revision">
            <small>本单已包含</small><strong>免费</strong><h3>1 次方向微调</h3>
            <p>调整当前核心页面的文案、重点、颜色或整体感觉；不新增页面和大功能。</p>
            {order.decision==="REVISION_REQUESTED"?<div className="option-used">✓ 本单免费微调已使用</div>:<button type="button" onClick={()=>setFeedbackOpen(!feedbackOpen)}>申请免费微调 <span>→</span></button>}
          </article>}
          <article className="technical-contact-option">
            <small>手机号回电 / 技术 QQ</small><strong>直接沟通</strong><h3>联系技术负责人</h3>
            <p>留下手机号申请联系，或添加技术 QQ 2145753049 详细沟通，不会自动产生任何费用。</p>
            {order.contactRequested&&<div className="option-used">✓ 手机联系申请已提交</div>}
            <button type="button" onClick={()=>setContactOpen(true)}>{order.contactRequested?"查看联系方式":"选择联系方式"} <span>→</span></button>
          </article>
        </div>
        {!order.isShowcase&&!isHomepagePlan&&feedbackOpen&&order.decision!=="REVISION_REQUESTED"&&<form className="feedback-form free-feedback" onSubmit={sendFeedback}><div><label>这一次想微调哪里？</label><p>免费微调适用于当前页面的方向修正，不包含新增页面、全新设计方向或新增业务功能。</p></div><textarea value={feedback} onChange={(event)=>setFeedback(event.target.value)} minLength={10} maxLength={1200} rows={5} required placeholder="例如：希望整体更稳重一些，首页重点应该突出预约服务，主色改成深蓝……"/><small>{feedback.length}/1200</small><button disabled={sendingFeedback}>{sendingFeedback?"正在提交…":"提交本次免费微调"}</button></form>}
      </section>
      {contactOpen&&<div className="technical-contact-backdrop" onMouseDown={(event)=>event.target===event.currentTarget&&setContactOpen(false)}>
        <section className="technical-contact-modal" role="dialog" aria-modal="true" aria-labelledby="technical-contact-title">
          <button className="technical-contact-close" type="button" onClick={()=>setContactOpen(false)} aria-label="关闭">×</button>
          <header><span>CONTACT TECHNICAL LEAD</span><h2 id="technical-contact-title">和技术负责人聊聊</h2><p>可以留下手机号申请联系，也可以直接添加技术 QQ。</p></header>
          {order.contactRequested?<div className="technical-contact-sent"><b>✓ 手机联系申请已发送</b><span>技术人员会尽快联系你；也可以通过下方 QQ 主动沟通。</span></div>:<form onSubmit={async(event)=>{event.preventDefault();if(await accept(contactMobile))setContactOpen(false)}}>
            <label><span>联系电话</span><input value={contactMobile} onChange={(event)=>setContactMobile(event.target.value.replace(/\D/g,"").slice(0,11))} inputMode="numeric" autoComplete="tel" pattern="1[0-9]{10}" maxLength={11} required placeholder="请输入11位手机号"/></label>
            <button disabled={accepting}>{accepting?"正在发送…":"提交并通知技术负责人"} <b>→</b></button>
            <small>提交后，系统会把手机号、订单号和需求摘要通过邮件通知技术负责人。</small>
          </form>}
          <div className="technical-qq"><div><small>也可以直接添加技术 QQ</small><b>2145753049</b><span>添加时备注订单号：{order.orderNo}</span></div><button type="button" onClick={async()=>{try{await navigator.clipboard.writeText("2145753049");setQqCopied(true)}catch{setQqCopied(false)}}}>{qqCopied?"已复制":"复制 QQ 号"}</button></div>
        </section>
      </div>}
    </>
  );
}

function deriveQuoteItems(proposal: Proposal) {
  const stages=proposal.milestones.length?proposal.milestones:[{name:"需求、设计与开发",hours:`${proposal.hours.min}–${proposal.hours.max} 小时`}];
  const weights=stages.map((stage)=>{const values=stage.hours.match(/\d+(?:\.\d+)?/g)?.map(Number)||[];return values.length?values.reduce((sum,value)=>sum+value,0)/values.length:1;});
  const total=weights.reduce((sum,value)=>sum+value,0)||1;
  let usedHoursMin=0,usedHoursMax=0,usedPriceMin=0,usedPriceMax=0;
  return stages.map((item,index) => {
    const values = item.hours.match(/\d+(?:\.\d+)?/g)?.map(Number) || [];
    const last=index===stages.length-1;
    const parsedMin=values[0]||0,parsedMax=values[1]||parsedMin;
    const hoursMin=last?Math.max(0,proposal.hours.min-usedHoursMin):Math.max(1,parsedMin||Math.round(proposal.hours.min*weights[index]/total));
    const hoursMax=last?Math.max(hoursMin,proposal.hours.max-usedHoursMax):Math.max(hoursMin,parsedMax||Math.round(proposal.hours.max*weights[index]/total));
    const priceMin=last?Math.max(0,proposal.price.min-usedPriceMin):Math.max(0,Math.round(proposal.price.min*weights[index]/total/100)*100);
    const priceMax=last?Math.max(priceMin,proposal.price.max-usedPriceMax):Math.max(priceMin,Math.round(proposal.price.max*weights[index]/total/100)*100);
    usedHoursMin+=hoursMin;usedHoursMax+=hoursMax;usedPriceMin+=priceMin;usedPriceMax+=priceMax;
    return {
      name: item.name,
      scope: "对应阶段的设计、开发、沟通确认与基础检查",
      hours: { min:hoursMin, max:hoursMax },
      price: { min:priceMin, max:priceMax },
    };
  });
}

function InfoList({ title, items }: { title: string; items: string[] }) {
  return (
    <div>
      <h3>{title}</h3>
      <ul>
        {items.map((item) => (
          <li key={item}>
            <span>✓</span>
            {item}
          </li>
        ))}
      </ul>
    </div>
  );
}

function OrderBrief({ order }: { order: Order }) {
  const tierName = ["PENDING","CONFIRMING"].includes(order.status) && ["TASTER","STANDARD","EXPERIENCE"].includes(order.serviceTier)
    ? `${order.serviceTierName}（以左侧专属金额为准）`
    : order.serviceTierName;
  return (
    <aside className="order-v2-card brief-v2">
      <span className="brief-label">你的需求</span>
      <h2>{order.projectType}</h2>
      <dl>
        <div><dt>体验套餐</dt><dd>{tierName}</dd></div>
        <div>
          <dt>联系人</dt>
          <dd>{order.customerName}</dd>
        </div>
        <div>
          <dt>补充资料</dt>
          <dd>{order.fileCount} 个文件</dd>
        </div>
        <div>
          <dt>当前状态</dt>
          <dd>{stageCopy[order.jobStage] || order.jobStage}</dd>
        </div>
        <div>
          <dt>交付方式</dt>
          <dd>订单页查看与下载，链接发至邮箱</dd>
        </div>
      </dl>
      <div className="brief-copy">
        <b>想法描述</b>
        <p>{order.idea}</p>
      </div>
      {order.features && (
        <div className="brief-copy">
          <b>希望的功能</b>
          <p>{order.features}</p>
        </div>
      )}
    </aside>
  );
}

function TerminalView({
  kind,
  title,
  copy,
  action,
}: {
  kind: "expired" | "failed";
  title: string;
  copy: string;
  action: string;
}) {
  return (
    <section className={`order-v2-terminal ${kind}`}>
      <div>{kind === "expired" ? "⌛" : "!"}</div>
      <span>{kind === "expired" ? "ORDER EXPIRED" : "MANUAL REVIEW"}</span>
      <h1>{title}</h1>
      <p>{copy}</p>
      <Link href="/">
        {action} <b>→</b>
      </Link>
    </section>
  );
}
