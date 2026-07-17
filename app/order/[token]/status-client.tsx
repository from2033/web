"use client";
/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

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
  paymentConfigured: boolean;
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
      const response = await fetch(`/api/orders/${token}/trade-no`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ tradeNo }),
      });
      const result = (await response.json()) as { error?: string };
      if (!response.ok) throw new Error(result.error || "核对失败");
      await refresh();
    } catch (next) {
      setError(next instanceof Error ? next.message : "核对失败");
    } finally {
      setChecking(false);
    }
  }
  async function accept() {
    setAccepting(true);
    setError("");
    try {
      const response = await fetch(`/api/orders/${token}/accept`, {
        method: "POST",
      });
      const result = (await response.json()) as {
        error?: string;
        message?: string;
      };
      if (!response.ok) throw new Error(result.error || "提交失败");
      setMessage(result.message || "已提交");
      await refresh();
    } catch (next) {
      setError(next instanceof Error ? next.message : "提交失败");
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
      setMessage(result.message || "修改意见已提交");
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
        <OrderStepper status={order.status} />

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
        {order.status === "EXPIRED" && (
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
            <div><b>原型文件和源码已准备好</b><span>下载后可自行打开、修改或部署，也可以继续找我们深化。</span></div>
            <a href={order.downloadUrl}>下载交付文件 <b>↓</b></a>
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

function OrderHeader({ orderNo }: { orderNo: string }) {
  return (
    <header className="order-v2-header">
      <Link className="order-v2-brand" href="/">
        <span>5656</span>
        <b>AI</b>
        <i />
        网站开发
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
  return (
    <div className="order-v2-grid">
      <section className="order-v2-card payment-card">
        <div className="order-v2-card-head">
          <span>支付宝付款</span>
          <small>本订单金额将在倒计时结束后失效</small>
        </div>
        <div className="payment-focus">
          <div className="payment-price">
            <small>订单专属实付金额</small>
            <b>¥{(order.amountCents / 100).toFixed(2)}</b>
            <span>请支付页面显示的准确金额</span>
          </div>
          <div className="payment-timer">
            <small>剩余时间</small>
            <b>{countdown}</b>
          </div>
        </div>
        {order.paymentConfigured && qrImageUrl ? (
          <img className="payment-qr" src={qrImageUrl} alt="支付宝收款二维码" />
        ) : (
          <div className="payment-qr empty">
            <b>支付宝</b>
            <span>收款码尚未配置</span>
          </div>
        )}
        <ol className="payment-steps">
          <li>
            <b>1</b>
            <span>打开支付宝扫描二维码</span>
          </li>
          <li>
            <b>2</b>
            <span>支付上方准确金额</span>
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
      <label>长时间未确认？填写支付宝订单号人工核对</label>
      <div>
        <input
          value={tradeNo}
          onChange={(event) => setTradeNo(event.target.value)}
          minLength={6}
          required
          placeholder="支付宝账单详情中的订单号"
        />
        <button disabled={checking}>{checking ? "核对中…" : "提交核对"}</button>
      </div>
    </form>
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
            <p>无需一直停留在这里，保存好订单链接即可随时查看。</p>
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
  accept: () => void;
  feedbackOpen: boolean;
  setFeedbackOpen: (value: boolean) => void;
  feedback: string;
  setFeedback: (value: string) => void;
  sendingFeedback: boolean;
  sendFeedback: (event: React.FormEvent) => void;
}) {
  const proposal = order.proposal!;
  return (
    <>
      <section className="result-hero">
        <div>
          <span>方案已准备好</span>
          <h1>
            我们先把你的想法，
            <br />
            做成了一个看得见的方向。
          </h1>
          <p>
            原型用于确认视觉和核心流程；下方规划与报价会在正式合作前由技术负责人再次审核。
          </p>
        </div>
        <div className="result-badge">
          <b>✓</b>
          <span>
            页面原型
            <br />
            <small>已通过基础检查</small>
          </span>
        </div>
      </section>
      <section className="prototype-card">
        <div className="prototype-toolbar">
          <div>
            <span>页面原型</span>
            <h2>先看看我们理解的方向</h2>
          </div>
          <div className="prototype-actions">
            <a href={order.previewUrl || "#"} target="_blank" rel="noreferrer">全屏打开 <b>↗</b></a>
            <a className="download" href={order.downloadUrl || "#"}>下载源码 <b>↓</b></a>
          </div>
        </div>
        <iframe
          src={order.previewUrl || ""}
          title="为本订单制作的核心页面原型"
          sandbox="allow-scripts"
        />
      </section>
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
          {order.decision === "ACCEPTED" ? (
            <div className="decision-state">
              <b>✓ 已申请继续开发</b>
              <span>技术人员会联系你确认正式范围</span>
            </div>
          ) : order.decision === "REVISION_REQUESTED" ? (
            <div className="decision-state revision">
              <b>修改意见已提交</b>
              <span>我们会结合补充内容重新确认</span>
            </div>
          ) : (
            <>
              <button
                className="quote-primary"
                onClick={accept}
                disabled={accepting}
              >
                {accepting ? "正在提交…" : "方向可以，联系我继续开发"}
                <span>→</span>
              </button>
              <button
                className="quote-secondary"
                onClick={() => setFeedbackOpen(!feedbackOpen)}
              >
                有些地方不对，提出修改
              </button>
            </>
          )}
          {feedbackOpen && (
            <form className="feedback-form" onSubmit={sendFeedback}>
              <label>请告诉我们哪里需要调整</label>
              <textarea
                value={feedback}
                onChange={(event) => setFeedback(event.target.value)}
                minLength={10}
                maxLength={1200}
                rows={5}
                required
                placeholder="例如：希望首页更偏科技感，重点应该是预约而不是商城……"
              />
              <small>{feedback.length}/1200</small>
              <button disabled={sendingFeedback}>
                {sendingFeedback ? "提交中…" : "提交修改意见"}
              </button>
            </form>
          )}
        </aside>
      </div>
    </>
  );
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
  return (
    <aside className="order-v2-card brief-v2">
      <span className="brief-label">你的需求</span>
      <h2>{order.projectType}</h2>
      <dl>
        <div><dt>体验套餐</dt><dd>{order.serviceTierName}</dd></div>
        <div>
          <dt>联系人</dt>
          <dd>{order.customerName}</dd>
        </div>
        <div>
          <dt>期望时间</dt>
          <dd>{order.deadline}</dd>
        </div>
        <div>
          <dt>补充资料</dt>
          <dd>{order.fileCount} 个文件</dd>
        </div>
        <div>
          <dt>当前状态</dt>
          <dd>{stageCopy[order.jobStage] || order.jobStage}</dd>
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
