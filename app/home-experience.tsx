"use client";

import { useState } from "react";

const outputs = [
  { icon: "页", title: "一个核心页面原型", copy: "不是效果图，而是可以在手机和电脑上直接打开的页面。" },
  { icon: "需", title: "需求理解与功能清单", copy: "把零散想法整理成目标用户、使用场景、页面和功能。" },
  { icon: "案", title: "开发方案与工时", copy: "说明怎么实现、分几个阶段、预计需要多少开发时间。" },
  { icon: "价", title: "初步价格区间", copy: "先了解大致投入，正式合作前再由技术人员确认报价。" },
];

const prices = [
  { title: "单页网站 / 活动页", price: "¥699 起", copy: "适合产品介绍、活动报名、个人服务和小型落地页。" },
  { title: "企业展示网站", price: "¥1,999 起", copy: "包含多页面、移动端适配、内容展示和基础上线配置。" },
  { title: "管理后台 / 业务系统", price: "¥4,999 起", copy: "根据账号、数据、流程和第三方接口等实际功能拆分报价。" },
];
const experienceTiers=[
  {value:"EXPERIENCE",price:"¥1",name:"想法体验",copy:"1 个核心页面、可下载 HTML 源码、需求规划与初步报价"},
  {value:"DEEPENED",price:"¥29",name:"深化原型",copy:"2–3 个关键页面、源码与运行说明，包含 1 次方向调整"},
  {value:"ASSESSMENT",price:"¥99",name:"可行性方案",copy:"4–6 个关键界面、可运行原型、完整技术拆解与风险评估"},
];

const faqs = [
  ["支付 1 元后多久能看到结果？", "目标是在付款后 24 小时内交付。遇到资料较多或需求复杂的项目，我们会先联系你确认重点。"],
  ["1 元交付的页面可以带走吗？", "可以。完成后可以下载本次原型的 HTML 文件和说明，自行打开、修改或部署；完整业务系统仍属于后续定制范围。"],
  ["如果原型理解错了怎么办？", "体验阶段可以补充一次关键信息。我们会根据补充内容修正需求理解，正式开发前仍会再次确认范围。"],
  ["正式开发一定要找你们吗？", "不需要。体验结果用于帮助你判断方向，你可以自由决定是否继续合作。"],
  ["为什么价格能比传统外包更低？", "优秀的大模型帮助我们减少重复沟通、基础编码和文档整理；同时由技术人员直接对接，没有销售和转包成本。"],
  ["可以负责域名、服务器和上线吗？", "可以。正式项目可以包含域名解析、服务器部署、HTTPS、数据库备份和上线后的维护支持。"],
];

export function HomeExperience() {
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [tier,setTier]=useState("EXPERIENCE");
  const selectedTier=experienceTiers.find(item=>item.value===tier)!;

  function startOrder() {
    setOpen(true);
  }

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
    <main className="new-site">
      <header className="new-header">
        <a className="new-brand" href="#top" aria-label="5656AI 网站开发首页"><span>5656</span><b>AI</b><i />网站开发</a>
        <nav><a href="#service">体验内容</a><a href="#advantage">为什么更划算</a><a href="#steps">合作流程</a><a href="#scope">服务说明</a><a href="/account">找回订单</a></nav>
        <button type="button" onClick={startOrder}>提交想法</button>
      </header>

      <section className="new-hero" id="top">
        <div className="new-hero-copy">
          <div className="new-badge"><span>¥1</span> 先体验，再决定是否合作</div>
          <h1>有一个网站或系统的想法？<br /><em>先做个页面看看。</em></h1>
          <p>你只需要说清楚想解决什么问题。我们会先制作一个核心页面原型，同时整理功能、开发方案、预计工时和初步报价。</p>
          <div className="new-actions"><button type="button" onClick={startOrder}>1 元提交需求</button><a href="#service">看看会得到什么 <span>↓</span></a></div>
          <ul><li>不需要专业需求文档</li><li>不需要先付大额定金</li><li>满意后再继续开发</li></ul>
        </div>

        <div className="result-example" aria-label="1元体验结果示例">
          <div className="result-top"><span>体验结果示例</span><small>需求已理解</small></div>
          <div className="result-project"><div className="result-logo">宠</div><div><small>客户想法</small><b>宠物门店在线预约系统</b></div></div>
          <div className="result-preview">
            <div className="preview-nav"><i /><span /><span /><b /></div>
            <div className="preview-copy"><small>预约宠物护理服务</small><b>让每一次<br />照顾更安心</b><p>选择服务和时间，到店无需等待</p><button>立即预约</button></div>
            <div className="preview-list"><span>今日可约</span><b>洗护套餐</b><small>10:30　14:00　16:30</small></div>
          </div>
          <div className="result-summary"><div><small>建议页面</small><b>6 个</b></div><div><small>核心功能</small><b>8 项</b></div><div><small>预计工时</small><b>32–46 小时</b></div></div>
        </div>
      </section>

      <section className="clarity-bar"><div><b>1 元购买的不是完整网站</b><span>而是一次低成本的需求验证；完成后页面文件和源码可以直接下载。</span></div><a href="#scope">查看详细说明</a></section>

      <section className="new-section" id="service">
        <div className="new-section-head"><span>体验内容</span><h2>不是只给你报个价，<br />而是先做出东西给你看。</h2><p>你可以通过实际页面判断我们有没有理解需求，也可以提前知道正式开发的大致范围。</p></div>
        <div className="output-grid">{outputs.map((item) => <article key={item.title}><span>{item.icon}</span><h3>{item.title}</h3><p>{item.copy}</p></article>)}</div>
      </section>

      <section className="reason-section" id="advantage">
        <div className="reason-copy"><span>价格为什么更合理</span><h2>减少中间成本，<br />把时间用在真正的开发上。</h2><p>我们借助优秀的大模型完成需求整理、页面原型、基础编码和测试，让重复工作更快完成。同时，客户直接与实际开发人员沟通，没有销售转述和层层转包。</p><blockquote>大模型帮助我们提高效率，<br />真实技术人员对项目结果负责。</blockquote></div>
        <div className="reason-list">
          <article><span>01</span><div><h3>大模型辅助提效</h3><p>更快整理需求、制作原型和处理基础开发工作。</p></div></article>
          <article><span>02</span><div><h3>直接对接开发者</h3><p>减少信息转述，重要问题直接得到技术判断。</p></div></article>
          <article><span>03</span><div><h3>按真实工作量报价</h3><p>拆分页面、功能和阶段，让客户知道费用花在哪里。</p></div></article>
          <article><span>04</span><div><h3>先确认方向再开发</h3><p>提前发现理解偏差，减少正式开发后的返工。</p></div></article>
        </div>
      </section>

      <section className="owner-section">
        <div className="owner-card"><span>技术负责人直接对接</span><h2>和你沟通的人，<br />就是实际负责开发的人。</h2><p>没有客服转述，也不会把项目转包给陌生团队。从需求判断、技术方案、核心开发到部署上线，由同一位技术负责人持续跟进。</p><div><b>需求沟通</b><i /> <b>方案确认</b><i /> <b>开发验收</b><i /> <b>部署售后</b></div></div>
        <div className="owner-points"><article><b>01</b><h3>重要问题直接得到技术判断</h3><p>能不能做、怎么做、哪里有风险，不需要经过多层转述。</p></article><article><b>02</b><h3>正式报价由技术人员审核</h3><p>大模型提供初步评估，最终范围、工时和价格由负责人确认。</p></article><article><b>03</b><h3>交付之后仍然找得到人</h3><p>部署、故障排查和后续迭代，都有明确的技术责任人。</p></article></div>
      </section>

      <section className="steps-section" id="steps">
        <div className="new-section-head compact"><span>合作流程</span><h2>四步，把想法做成真正能用的产品。</h2></div>
        <ol><li><b>1</b><div><h3>说说你的想法</h3><p>用自己的话描述目标、用户和希望实现的功能。</p></div></li><li><b>2</b><div><h3>1 元查看原型</h3><p>我们制作核心页面，并整理功能、技术方案和初步报价。</p></div></li><li><b>3</b><div><h3>确认正式方案</h3><p>真实技术人员与你确认范围、工期、价格和交付方式。</p></div></li><li><b>4</b><div><h3>开发、验收、上线</h3><p>按阶段推进开发，验收后协助完成部署上线。</p></div></li></ol>
      </section>

      <section className="price-section">
        <div className="new-section-head compact"><span>参考价格</span><h2>先知道大致预算，再决定要不要开始。</h2><p>以下是常见项目的起步价格，用于帮助判断预算，不是强制套餐。正式报价会拆分到页面、功能和开发阶段。</p></div>
        <div className="price-grid">{prices.map((item) => <article key={item.title}><span>{item.title}</span><b>{item.price}</b><p>{item.copy}</p></article>)}</div>
        <small className="price-note">第三方短信、支付、地图、云服务器、域名和商业素材等费用会单独说明，不隐藏在开发报价中。</small>
      </section>

      <section className="scope-section" id="scope">
        <div className="scope-copy"><span>服务说明</span><h2>体验与正式开发的边界，<br />我们提前说清楚。</h2><p>体验费购买的是需求理解和可运行原型，不是完整网站或系统。你可以下载并带走原型源码；如果需要真实数据、后台业务、部署与长期维护，再决定是否找我们继续。</p></div>
        <div className="scope-table"><div className="scope-yes"><h3>体验中包含</h3><p>可打开的页面原型</p><p>原型页面源码下载</p><p>需求、页面与功能清单</p><p>技术路线建议</p><p>预计工时和初步报价</p></div><div><h3>正式开发后提供</h3><p>完整前端与后台功能</p><p>数据库和业务接口</p><p>生产项目完整源代码</p><p>服务器与域名部署</p><p>验收、维护和售后</p></div></div>
      </section>

      <section className="faq-section"><div><span>常见问题</span><h2>付款之前，<br />你可能还想知道这些。</h2><p>我们尽量把规则提前写清楚，减少后续沟通中的误解。</p></div><div className="faq-list">{faqs.map(([question, answer], index) => <details key={question} open={index === 0}><summary>{question}<span>＋</span></summary><p>{answer}</p></details>)}</div></section>

      <section className="new-cta"><div><span>不确定这个想法值不值得做？</span><h2>先花 1 元，看见它的第一步。</h2><p>体验费可在正式项目款中抵扣。</p></div><button type="button" onClick={startOrder}>提交我的想法 <span>→</span></button></section>

      <footer className="new-footer"><a className="new-brand inverse" href="#top"><span>5656</span><b>AI</b><i />网站开发</a><p>网站、管理后台与业务系统的设计、开发和部署。</p><div><a href="#service">体验内容</a><a href="#advantage">我们的优势</a><a href="#scope">服务说明</a><a href="/account">找回订单</a></div><small>© 2026 5656AI · web.5656ai.com</small></footer>

      {open && <div className="new-modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && setOpen(false)}>
        <section className="new-order-modal" role="dialog" aria-modal="true" aria-labelledby="order-title">
          <button className="new-modal-close" type="button" onClick={() => setOpen(false)} aria-label="关闭">×</button>
          <header><div><span>先做出来，再决定下一步</span><h2 id="order-title">说说你想做什么</h2><p>不需要使用专业术语，我们会帮你整理。</p></div><b>{selectedTier.price}<small>{selectedTier.name}</small></b></header>
          <form onSubmit={submit} className="new-idea-form">
            <div className="tier-picker"><span>选择体验深度</span><div>{experienceTiers.map(item=><label className={tier===item.value?"active":""} key={item.value}><input type="radio" name="serviceTier" value={item.value} checked={tier===item.value} onChange={()=>setTier(item.value)}/><b>{item.price}<small>{item.name}</small></b><p>{item.copy}</p></label>)}</div></div>
            <div className="new-field-row"><label><span>怎么称呼你 *</span><input name="customerName" required maxLength={40} placeholder="你的称呼" /></label><label><span>手机号 *</span><input name="mobile" required inputMode="tel" pattern="1[0-9]{10}" maxLength={11} placeholder="用于订单沟通" /></label></div>
            <label><span>邮箱 *</span><input name="email" type="email" required maxLength={180} autoComplete="email" placeholder="用于接收订单链接和免密找回，请确认填写正确"/><small>关闭页面也没关系：订单链接会发到邮箱，之后可凭邮箱一键登录。</small></label>
            <div className="new-field-row"><label><span>微信号</span><input name="wechat" maxLength={80} placeholder="选填" /></label><label><span>想做什么 *</span><select name="projectType" required defaultValue=""><option value="" disabled>请选择类型</option><option value="website">企业 / 品牌网站</option><option value="store">商城 / 交易网站</option><option value="admin">管理后台</option><option value="system">业务系统</option><option value="tool">在线工具</option><option value="other">其他想法</option></select></label></div>
            <label><span>详细说说你的想法 *</span><textarea name="idea" required minLength={20} maxLength={4000} rows={6} placeholder="例如：我开了一家宠物店，想让客户在线选择服务和预约时间，我可以在后台管理预约……" /></label>
            <label><span>希望有哪些功能</span><textarea name="features" maxLength={2000} rows={3} placeholder="不知道可以不填，例如：登录、预约、支付、订单管理。" /></label>
            <div className="new-field-row"><label><span>参考网站</span><input name="references" maxLength={1000} placeholder="可粘贴网址，选填" /></label><label><span>期望上线时间</span><select name="deadline" defaultValue="unsure"><option value="unsure">暂不确定</option><option value="urgent">1个月以内</option><option value="normal">1–3个月</option><option value="flexible">3个月以上</option></select></label></div>
            <label className="new-file-field"><span>补充资料</span><input name="files" type="file" multiple accept=".pdf,.doc,.docx,.txt,.jpg,.jpeg,.png,.zip" /><small>选填，最多 3 个文件，每个不超过 10MB。</small></label>
            <label className="new-consent"><input name="accepted" type="checkbox" required /><span>我已了解体验套餐交付的是页面原型、源码与开发规划，不是完整网站或系统；并同意为订单交付和找回处理所提交的信息。</span></label>
            {error && <p className="new-form-error" role="alert">{error}</p>}
            <button className="new-form-submit" type="submit" disabled={submitting}>{submitting ? "正在创建体验订单…" : `创建 ${selectedTier.price} ${selectedTier.name}订单`}<span>→</span></button>
          </form>
        </section>
      </div>}
    </main>
  );
}
