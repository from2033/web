"use client";

import { useState } from "react";

const deliverables = [
  { number: "01", title: "核心页面原型", copy: "把抽象想法变成一个可以直接打开、真实感受的页面方向。" },
  { number: "02", title: "需求理解报告", copy: "梳理目标用户、使用场景和核心问题，确认我们没有理解偏。" },
  { number: "03", title: "功能与技术规划", copy: "拆出页面、功能、开发阶段和技术方案，明确接下来怎么做。" },
  { number: "04", title: "工时与初步报价", copy: "给出开发范围、预计工时与价格区间，由真实技术人员最终审核。" },
];

const advantages = [
  ["先看，再决定", "不靠销售话术。先用一个真实页面验证我们是否理解你的需求。"],
  ["大模型提效", "优秀的大模型辅助分析、原型、编码和测试，减少机械与重复劳动。"],
  ["直接对接技术", "没有层层转述和转包。正式项目由实际负责开发的人与你沟通。"],
  ["报价拆得清楚", "按页面、功能和阶段评估工时，简单需求不会按大型系统收费。"],
];

export function HomeExperience() {
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError("");
    try {
      const response = await fetch("/api/orders", { method: "POST", body: new FormData(event.currentTarget) });
      const result = await response.json() as { paymentUrl?: string; error?: string };
      if (!response.ok || !result.paymentUrl) throw new Error(result.error || "提交失败，请稍后重试");
      window.location.assign(result.paymentUrl);
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : "提交失败，请稍后重试");
      setSubmitting(false);
    }
  }

  return (
    <main>
      <header className="site-header">
        <a className="brand" href="#top" aria-label="5656AI 网站开发首页"><b>5656<span>AI</span></b><i /><small>网站开发</small></a>
        <nav><a href="#get">1元能得到什么</a><a href="#why">为什么更合理</a><a href="#process">服务流程</a><a href="#boundary">服务说明</a></nav>
        <button className="nav-cta" type="button" onClick={() => setOpen(true)}>提交想法 <span>↗</span></button>
      </header>

      <section className="hero" id="top">
        <div className="hero-grid" aria-hidden="true" />
        <div className="hero-copy">
          <p className="kicker"><span>1</span> 元需求体验 · 不满意，不必继续</p>
          <h1>把脑中的想法，<br />先变成一个<br /><em>看得见的页面。</em></h1>
          <p className="hero-lead">想做网站、管理后台或业务系统？先告诉我们你的想法。我们会制作一个核心页面原型，梳理功能、技术方案、预计工时和初步报价。</p>
          <div className="hero-actions"><button className="primary-button" type="button" onClick={() => setOpen(true)}>花 1 元试试 <span>→</span></button><a href="#get">先看看能得到什么</a></div>
          <div className="trust-row"><span>✓ 无需先付高额定金</span><span>✓ 真实技术人员负责</span><span>✓ 正式合作可抵扣 1 元</span></div>
        </div>

        <div className="hero-stage" aria-label="从想法到页面原型示意">
          <div className="idea-note"><small>你的想法</small><p>“我想做一个让客户在线预约、商家管理订单的系统……”</p><span>原始需求 / 09:41</span></div>
          <div className="flow-line"><i /><b>正在理解并制作</b><i /></div>
          <div className="browser-card">
            <div className="browser-bar"><span /><span /><span /><b>preview.5656ai.com</b></div>
            <div className="browser-body"><div className="mini-nav"><i /><span /><span /><button /></div><div className="mini-copy"><small>SMART BOOKING</small><b>让每一次预约<br />都简单一点。</b><p /><p /><button>立即预约</button></div><div className="mini-panel"><span>今日预约</span><b>12</b><i /><i /><i /></div></div>
          </div>
          <div className="result-ticket"><span>交付内容</span><b>页面原型 + 开发规划</b><small>预计工时 32–46 小时</small></div>
        </div>
      </section>

      <section className="promise-strip"><p><b>不是“1 元做完整网站”</b><span>1 元购买的是需求理解、一个核心页面原型、功能规划和初步报价。</span></p><a href="#boundary">查看服务边界 →</a></section>

      <section className="section deliverables" id="get">
        <div className="section-heading"><div><span className="section-label">WHAT YOU GET / 体验交付</span><h2>只花 1 元，<br />先把方向看清楚。</h2></div><p>我们不是给你一份空泛报价，而是先做出足以判断方向的内容。你能看见我们如何理解需求，也能知道正式开发大概要做什么。</p></div>
        <div className="deliverable-grid">{deliverables.map((item) => <article key={item.number}><span>{item.number}</span><div className={`deliverable-icon icon-${item.number}`}><i /><i /><i /></div><h3>{item.title}</h3><p>{item.copy}</p></article>)}</div>
      </section>

      <section className="ai-section" id="why">
        <div className="ai-copy"><span className="section-label light">WHY AFFORDABLE / 为什么价格更合理</span><h2>大模型负责提效，<br /><em>真实技术人员负责结果。</em></h2><p>我们把优秀的大模型融入需求分析、页面原型、代码编写和测试流程，减少重复沟通与机械工作。客户直接对接技术人员，也减少了销售、转包和多层项目管理成本。</p><blockquote>不是降低开发质量，<br />而是降低你做决定的成本。</blockquote></div>
        <div className="responsibility-board">
          <div className="board-head"><span>工作如何分配</span><b>效率 × 责任</b></div>
          <article><small>优秀大模型</small><h3>让过程更高效</h3><ul><li>整理和补全需求</li><li>制作页面原型</li><li>辅助编码与测试</li><li>生成项目文档</li></ul></article>
          <article className="human"><small>真实技术人员</small><h3>对最终结果负责</h3><ul><li>审核技术方案</li><li>确认工时与报价</li><li>完成核心功能</li><li>部署上线与售后</li></ul></article>
        </div>
      </section>

      <section className="section advantages">
        <span className="section-label">OUR WAY / 我们的方式</span><div className="advantage-title"><h2>少一点承诺，<br />先多给你一点确定。</h2><p>把最容易产生误解的阶段提前：先确认需求和页面方向，再进入正式开发。</p></div>
        <div className="advantage-grid">{advantages.map(([title, copy], index) => <article key={title}><span>0{index + 1}</span><h3>{title}</h3><p>{copy}</p></article>)}</div>
      </section>

      <section className="process-section" id="process">
        <div><span className="section-label light">HOW IT WORKS / 服务流程</span><h2>从一个想法，<br />到真正上线。</h2></div>
        <ol><li><span>01</span><i>说</i><h3>提交你的想法</h3><p>不用写专业需求文档，用自己的话说清楚想解决什么问题。</p></li><li><span>02</span><i>看</i><h3>支付 1 元看原型</h3><p>我们理解需求，制作核心页面，同时整理功能和开发计划。</p></li><li><span>03</span><i>定</i><h3>确认范围与报价</h3><p>真实技术人员审核工时和报价，你可以补充需求或决定是否继续。</p></li><li><span>04</span><i>做</i><h3>正式开发与上线</h3><p>确认合作后分阶段开发、验收、部署，体验费可抵正式项目款。</p></li></ol>
      </section>

      <section className="boundary-section" id="boundary">
        <div className="boundary-card"><span className="section-label">CLEAR BOUNDARY / 服务说明</span><h2>1 元体验，买到什么？</h2><div className="boundary-columns"><div><b>包含</b><p>一个核心页面方向</p><p>需求理解与功能清单</p><p>初步技术方案</p><p>预计工时与价格区间</p></div><div className="not-included"><b>暂不包含</b><p>完整网站或后台系统</p><p>正式业务数据与接口</p><p>生产服务器与域名部署</p><p>可直接商用的完整源代码</p></div></div><small>页面原型用于确认方向，正式项目的范围、工期与价格以技术人员审核后的方案为准。</small></div>
        <div className="boundary-cta"><span>你的想法可能只差一个开始。</span><h2>先花 1 元，<br />看看它能变成什么样。</h2><button className="primary-button dark" type="button" onClick={() => setOpen(true)}>提交我的想法 <span>→</span></button><p>预计 3 分钟完成提交 · 付款后进入制作队列</p></div>
      </section>

      <footer><a className="brand inverse" href="#top"><b>5656<span>AI</span></b><i /><small>网站开发</small></a><p>网站、管理后台与业务系统的设计、开发和部署。</p><div><a href="#get">1元体验</a><a href="#why">我们的优势</a><a href="#boundary">服务说明</a></div><small>© 2026 5656AI · web.5656ai.com</small></footer>

      {open && <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && setOpen(false)}>
        <section className="order-modal" role="dialog" aria-modal="true" aria-labelledby="order-title">
          <button className="modal-close" type="button" onClick={() => setOpen(false)} aria-label="关闭">×</button>
          <div className="modal-intro"><span className="section-label light">¥1 IDEA EXPERIENCE</span><h2 id="order-title">把你的想法<br />告诉我们。</h2><p>不需要专业术语。说清楚你想服务谁、解决什么问题就够了。</p><div><b>你将获得</b><span>核心页面原型</span><span>需求理解报告</span><span>功能与技术规划</span><span>工时与初步报价</span></div><small>1 元为需求体验服务费；进入正式项目后可抵扣。</small></div>
          <form onSubmit={submit} className="idea-form">
            <div className="field-row"><label><span>怎么称呼你 *</span><input name="customerName" required maxLength={40} placeholder="你的称呼" /></label><label><span>手机号 *</span><input name="mobile" required inputMode="tel" pattern="1[0-9]{10}" maxLength={11} placeholder="用于订单沟通" /></label></div>
            <div className="field-row"><label><span>微信号</span><input name="wechat" maxLength={80} placeholder="选填，方便后续沟通" /></label><label><span>想做什么 *</span><select name="projectType" required defaultValue=""><option value="" disabled>请选择类型</option><option value="website">企业 / 品牌网站</option><option value="store">商城 / 交易网站</option><option value="admin">管理后台</option><option value="system">业务系统</option><option value="tool">在线工具</option><option value="other">其他想法</option></select></label></div>
            <label><span>你的想法 *</span><textarea name="idea" required minLength={20} maxLength={4000} rows={6} placeholder="例如：我开了一家宠物店，想让客户在线选择服务和预约时间，我可以在后台管理预约……" /></label>
            <label><span>希望有哪些功能</span><textarea name="features" maxLength={2000} rows={3} placeholder="不知道也没关系。可以填写登录、预约、支付、订单管理等。" /></label>
            <div className="field-row"><label><span>喜欢的参考网站</span><input name="references" maxLength={1000} placeholder="可粘贴网址，选填" /></label><label><span>期望上线时间</span><select name="deadline" defaultValue="unsure"><option value="unsure">暂不确定</option><option value="urgent">1个月以内</option><option value="normal">1–3个月</option><option value="flexible">3个月以上</option></select></label></div>
            <label className="file-field"><span>补充资料</span><input name="files" type="file" multiple accept=".pdf,.doc,.docx,.txt,.jpg,.jpeg,.png,.zip" /><small>选填，最多 3 个文件，每个不超过 10MB。</small></label>
            <label className="consent"><input name="accepted" type="checkbox" required /><span>我已了解 1 元交付的是核心页面原型与开发规划，不是完整网站或系统；并同意为本次服务处理所提交的信息。</span></label>
            {error && <p className="form-error" role="alert">{error}</p>}
            <button className="form-submit" type="submit" disabled={submitting}>{submitting ? "正在创建体验订单…" : "创建 1 元体验订单"}<span>→</span></button>
          </form>
        </section>
      </div>}
    </main>
  );
}
