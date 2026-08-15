"use client";

import { useEffect, useRef, useState } from "react";
import { StreamingAsr, streamingAsrSupported } from "./streaming-asr";
import { adaptiveFetch } from "@/lib/adaptive-captcha-client";

const outputs = [
  { icon: "页", title: "三套首页方案", copy: "同一份需求，做成三种结构与视觉方向" },
  { icon: "源", title: "对应前端源码", copy: "三套方案都可以下载、保存和继续修改" },
  { icon: "单", title: "功能清单", copy: "把页面、功能和开发阶段逐项拆解清楚" },
  { icon: "价", title: "工时与报价", copy: "提前了解正式开发范围与预估成本" },
];

const cases = [
  { key:"factory", type:"企业官网", title:"制造企业中英文官网", problem:"产品资料很多，但客户找不到重点，也不方便海外客户询盘。", tags:["首页","产品中心","应用案例","在线询盘"], note:"通常需要客户提供 Logo、公司介绍、产品图片与参数。", tone:"indigo", screenTitle:"精密制造，让交付更可靠", metrics:["12 个产品分类","中 / 英双语","询盘表单"], image:"/showcases/precision-manufacturing.jpg", orderUrl:"/order/f5cab6c3b71c561cf535dd1452429aa4831b89d14908be14" },
  { key:"consulting", type:"企业官网", title:"专业服务公司品牌站", problem:"业务说得不清楚，客户看完仍不知道能解决什么问题。", tags:["品牌首页","服务详情","团队介绍","联系表单"], note:"通常需要客户提供品牌素材、服务介绍与团队资料。", tone:"teal", screenTitle:"把复杂服务，讲得简单可信", metrics:["6 项核心服务","8 个内容页面","线索收集"], image:"/showcases/professional-consulting.jpg", orderUrl:"/order/9ac4e8d1452d7e95d5036315a0a15b4dc7cdc0997945c9b3" },
  { key:"crm", type:"内部系统", title:"销售客户跟进系统", problem:"客户记录散落在微信和表格里，负责人无法掌握跟进状态。", tags:["客户档案","跟进记录","销售漏斗","到期提醒"], note:"适合 5–100 人销售团队，可按现有表格和流程定制。", tone:"blue", screenTitle:"销售工作台", metrics:["128 个客户","23 条待跟进","¥36.8万商机"], image:"/showcases/sales-crm.jpg", orderUrl:"/order/aa8b735bf5ab2b53e21fde9b9474a270969667e07fc09784" },
  { key:"production", type:"内部系统", title:"订单与生产进度看板", problem:"销售、生产和仓库反复问进度，订单延期后才被发现。", tags:["订单排期","生产节点","异常预警","交付看板"], note:"适合制造、加工和贸易企业，可对接现有订单数据。", tone:"orange", screenTitle:"今日生产进度", metrics:["42 个订单","87% 按期率","3 项异常"], image:"/showcases/production-control.jpg", orderUrl:"/order/4211c439a7ea20588db98f24be19d86d3c7dd443ff8be049" },
  { key:"approval", type:"效率工具", title:"费用申请与审批系统", problem:"报销靠聊天记录传递，单据容易遗漏，月底统计困难。", tags:["申请单","多级审批","票据附件","财务导出"], note:"可按部门、金额和费用类型配置不同审批流程。", tone:"violet", screenTitle:"费用审批中心", metrics:["16 条待审批","¥8.6万本月费用","2.4天平均处理"], image:"/showcases/expense-approval.jpg", orderUrl:"/order/9de07c35cff1cc28291197ba5b5c45b72227384911bb13fe" },
  { key:"booking", type:"门店经营", title:"预约与会员管理系统", problem:"预约靠电话和微信登记，高峰期容易冲突，也无法持续运营会员。", tags:["在线预约","排班管理","会员档案","到店提醒"], note:"适合美容、维修、培训和本地服务门店。", tone:"green", screenTitle:"门店经营概览", metrics:["36 个今日预约","82% 到店率","1,286 位会员"], image:"/showcases/pet-booking.jpg", orderUrl:"/order/e1c93d28a18e6c68d9d4c83fe026241ddd9d2e05c115c993" },
];
const entryTiers=[
  {value:"TASTER",price:"¥3.9",name:"单方案体验",tag:"1 套首页",copy:"1 套成品首页方案",items:["1 套首页或核心工作台","可下载的对应前端源码","功能与开发规划"],note:"适合先看一个明确方向"},
  {value:"STANDARD",price:"¥5.9",name:"双方案对比",tag:"2 套首页",copy:"2 套不同首页方案",items:["2 套不同设计方向","2 套可下载的对应前端源码","放在一起对比选择"],note:"不是简单换颜色"},
  {value:"EXPERIENCE",price:"¥7.9",name:"三方案优选",tag:"3 套首页",copy:"3 套不同首页方案",items:["3 套不同设计方向","3 套可下载的对应前端源码","更充分地对比选择"],note:"结构与视觉方向都不同"},
] as const;
type Showcase={slug:string;title:string;category:string;summary:string;orderUrl:string;previewUrl:string;deliveredAt:string};
function joinSpeechText(base:string,speech:string){
  const left=base.trimEnd();
  const right=speech.trim();
  if(!left)return right;
  if(!right)return left;
  return `${left}${/[，。！？；：、\s]$/.test(left)?"":"。"}${right}`;
}

const faqs = [
  ["三个首页方案套餐有什么区别？", "区别只在可对比的方案数量：单方案体验 1 套、双方案对比 2 套、三方案优选 3 套。系统类项目对应核心工作台方案，每套都包含可下载的前端源码。"],
  ["双方案和三方案只是换颜色吗？", "不是。不同方案会在页面结构、内容重点、字体层级、版式节奏和视觉风格上形成清楚差异，让你真正比较不同方向，而不是把同一页面简单换色。"],
  ["付款后多久能看到结果？", "通常 15–60 分钟可以看到结果。高峰期会按付款顺序排队；资料较多或需求复杂时，我们会先联系你确认重点，目标在 24 小时内交付。"],
  ["交付的页面可以带走吗？", "可以。每套首页或核心工作台方案都会包含对应前端源码，可自行打开和修改；它们不是完整网站或业务系统的全部源码。"],
  ["为什么体验价格这么低？", "这是一次低成本的正式需求体验，用于先看见成品首页，再决定是否继续合作。付款后系统自动核账并开始处理，不需要发送付款截图。"],
  ["套餐包含免费修改吗？", "三个套餐按方案数量交付，不包含免费修改。双方案和三方案的价值是一次看到 2 套或 3 套不同方向；选定方向后，如需继续修改或扩展页面，可以再选择深化制作。"],
  ["正式开发一定要找你们吗？", "不需要。体验结果用于帮助你判断方向，你可以自由决定是否继续合作。"],
  ["可以继续做成正式网站或系统吗？", "可以。体验确认方向后，可继续深化页面，或由技术人员确认完整功能、素材、工期、部署和正式报价。"],
  ["不想先创建体验订单，可以直接沟通吗？", "可以。你可以直接添加 QQ 2145753049，先说明想做的网站或系统、希望解决的问题和大致时间，再决定是否创建体验订单。"],
];

function CasePreview({item}:{item:(typeof cases)[number]}){
  let content:React.ReactNode;
  if(item.key==="factory")content=<div className="template-factory"><nav><b>HENGTAI <i>恒泰智造</i></b><span>产品中心　解决方案　服务支持　关于恒泰</span><button>获取报价</button></nav><main><div><small>PRECISION MANUFACTURING</small><h4>精密制造，<br/>让交付更可靠</h4><p>从核心零部件到整套制造解决方案，为全球客户提供稳定、可追溯的品质。</p><button>探索产品系列　→</button></div><div className="factory-machine"><i/><i/><i/><b>±0.005<small>加工精度 / mm</small></b></div></main><footer><span><b>18 年</b>制造经验</span><span><b>36 个</b>出口国家</span><span><b>ISO 9001</b>质量体系</span></footer></div>;
  else if(item.key==="consulting")content=<div className="template-consulting"><nav><b>序章咨询</b><span>服务领域　行业洞察　客户故事　关于我们</span><button>预约顾问</button></nav><main><small>让战略真正发生</small><h4>把复杂问题，<br/>变成清晰的增长路径。</h4><p>从业务诊断到组织落地，与企业管理者共同解决真正影响增长的问题。</p><div><button>了解咨询服务</button><span>超过 <b>120</b> 家成长型企业选择</span></div></main><aside><small>INSIGHT / 01</small><blockquote>增长不是做更多，<br/>而是找到最重要的事。</blockquote><div><span>战略梳理</span><span>组织效能</span><span>数字化转型</span></div></aside></div>;
  else if(item.key==="crm")content=<div className="template-crm template-app"><aside><b>领航 CRM</b><span className="active">⌂　工作台</span><span>◎　客户管理</span><span>◇　销售机会</span><span>□　跟进任务</span><span>▦　数据分析</span><small>本月目标完成率<b>76%</b><i/></small></aside><main><header><div><small>7月18日，星期六</small><h4>上午好，销售一部</h4></div><button>＋ 新增客户</button></header><div className="crm-stats"><article><small>新增线索</small><b>28</b><em>↑ 12.5%</em></article><article><small>跟进中客户</small><b>86</b><em>今日 14 个</em></article><article><small>预计成交额</small><b>¥368,000</b><em>↑ 8.2%</em></article></div><section><div className="crm-funnel"><b>销售漏斗</b><p><span>初步接洽　42</span><i/><span>需求确认　28</span><i/><span>方案报价　16</span><i/><span>商务谈判　9</span></p></div><div className="crm-tasks"><b>今日待办 <em>6</em></b><p><i/>回访华东设备有限公司<small>10:30</small></p><p><i/>发送第二版报价方案<small>14:00</small></p><p><i/>确认下周演示时间<small>16:30</small></p></div></section></main></div>;
  else if(item.key==="production")content=<div className="template-production"><header><div><small>华东一厂 · 实时生产中心</small><h4>订单与生产进度</h4></div><span>● 数据实时更新</span><button>2026年7月18日</button></header><div className="production-kpis"><article><small>今日计划</small><b>42<em>单</em></b></article><article><small>生产进行中</small><b>18<em>单</em></b></article><article><small>按期完成率</small><b>87<em>%</em></b></article><article className="warn"><small>异常预警</small><b>3<em>项</em></b></article></div><main><div><b>产线进度</b><p><span>A01 精密加工线<small>订单 HT-260718-01</small></span><i><em style={{width:"82%"}}/></i><strong>82%</strong></p><p><span>B03 装配测试线<small>订单 HT-260716-08</small></span><i><em style={{width:"64%"}}/></i><strong>64%</strong></p><p><span>C02 包装交付线<small>订单 HT-260715-12</small></span><i><em style={{width:"95%"}}/></i><strong>95%</strong></p></div><aside><b>异常提醒</b><p><i>!</i><span>原材料到货延迟<small>B03 产线 · 12分钟前</small></span></p><p><i>!</i><span>质检数据待确认<small>A01 产线 · 36分钟前</small></span></p></aside></main></div>;
  else if(item.key==="approval")content=<div className="template-approval template-app"><aside><b>轻舟 OA</b><span>工作台</span><span className="active">费用审批 <i>16</i></span><span>我的申请</span><span>财务管理</span><span>流程设置</span></aside><main><header><div><small>企业效率工具</small><h4>费用审批中心</h4></div><button>＋ 发起申请</button></header><div className="approval-flow"><article className="done"><i>✓</i><span>申请人提交<small>王晓明 · 09:24</small></span></article><em/><article className="active"><i>2</i><span>部门负责人<small>等待李经理审批</small></span></article><em/><article><i>3</i><span>财务复核<small>尚未开始</small></span></article><em/><article><i>4</i><span>付款完成<small>尚未开始</small></span></article></div><section><div><small>市场活动费用 · FY20260718016</small><h5>华东区客户交流会场地费</h5><p><span>申请部门<b>市场部</b></span><span>费用类型<b>活动费用</b></span><span>申请金额<b>¥ 12,800.00</b></span></p><blockquote>用于7月华东区重点客户线下交流活动，附件包含场地报价单与活动方案。</blockquote></div><aside><b>审批意见</b><textarea readOnly value="预算范围内，同意本次申请。"/><button>同意并转交财务</button><button>退回修改</button></aside></section></main></div>;
  else content=<div className="template-booking"><div className="booking-phone"><header><i>悦然</i><span>我的预约</span></header><main><small>专业护理 · 放松时刻</small><h4>今天，给自己<br/>留一点时间。</h4><div><b>深层舒缓护理</b><span>60分钟 · ¥298</span><button>立即预约</button></div><p><i/><span>已有 1,286 位会员选择</span></p></main></div><div className="booking-desk"><header><div><small>悦然生活馆 · 人民广场店</small><h4>今日预约排班</h4></div><button>＋ 新增预约</button></header><div className="booking-kpis"><span><small>今日预约</small><b>36</b></span><span><small>预计到店</small><b>31</b></span><span><small>空闲时段</small><b>8</b></span></div><section><div className="booking-times"><span>10:00</span><span>11:00</span><span>12:00</span><span>13:00</span><span>14:00</span></div><div className="booking-slots"><article style={{gridRow:"1 / 3"}}><b>陈女士</b><small>深层护理 · 小雅</small></article><article style={{gridRow:"3 / 5"}}><b>王先生</b><small>肩颈放松 · 安安</small></article><article style={{gridRow:"2 / 4",gridColumn:"2"}}><b>李女士</b><small>面部护理 · 小林</small></article></div></section></div></div>;
  return <div className={`case-browser case-${item.tone}`} aria-label={`${item.title}页面示例`}>
    <div className="case-browser-top"><i/><i/><i/><span>基础模板预览 · 根据实际需求定制</span></div>
    {content}
  </div>
}

function StandardCasePreview({item}:{item:(typeof cases)[number]}){
  return <a className={`case-browser standard-case-shot case-${item.tone}`} href={item.orderUrl} target="_blank" rel="noreferrer" aria-label={`查看${item.title}完整示范订单`}>
    <div className="case-browser-top"><i/><i/><i/><span>标准化完整交付 · 已通过展示审核</span></div>
    <img src={item.image} alt={`${item.title}标准化页面成品截图`} loading="eager"/>
    <span className="standard-case-open">查看完整页面与交付方案 <b>↗</b></span>
  </a>;
}

function Brand(){return <span className="brand-lockup"><span className="brand-symbol"><b>56</b><i>AI</i></span><span className="brand-name"><b>5656AI</b><small>网站与系统定制</small></span></span>}

export function HomeExperience() {
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [caseIndex, setCaseIndex] = useState(0);
  const [casePaused, setCasePaused] = useState(false);
  const [showcases, setShowcases] = useState<Showcase[]>([]);
  const [idea,setIdea]=useState("");
  const [voiceListening,setVoiceListening]=useState(false);
  const [voiceStarting,setVoiceStarting]=useState(false);
  const [voiceFinishing,setVoiceFinishing]=useState(false);
  const [voiceMessage,setVoiceMessage]=useState("");
  const [idempotencyKey,setIdempotencyKey]=useState("");
  const ideaTextareaRef=useRef<HTMLTextAreaElement|null>(null);
  const streamingAsrRef=useRef<StreamingAsr|null>(null);
  const voiceBaseIdeaRef=useRef("");
  const [selectedTierValue,setSelectedTierValue]=useState<(typeof entryTiers)[number]["value"]>("EXPERIENCE");
  const selectedTier=entryTiers.find((tier)=>tier.value===selectedTierValue)!;
  const activeCase=cases[caseIndex];
  const featuredShowcase=showcases[0];

  useEffect(()=>{if(open||casePaused)return;const timer=window.setInterval(()=>setCaseIndex((current)=>(current+1)%cases.length),7500);return()=>window.clearInterval(timer);},[open,casePaused]);
  useEffect(()=>{let live=true;fetch("/api/showcases").then((response)=>response.ok?response.json():null).then((payload:{items?:Showcase[]}|null)=>{if(live&&payload?.items)setShowcases(payload.items)}).catch(()=>{});return()=>{live=false}},[]);
  useEffect(()=>()=>streamingAsrRef.current?.cancel(),[]);
  useEffect(()=>{
    const resetRestoredOrderForm=(event:PageTransitionEvent)=>{
      if(!event.persisted)return;
      streamingAsrRef.current?.cancel();
      streamingAsrRef.current=null;
      setOpen(false);
      setSubmitting(false);
      setError("");
      setIdempotencyKey("");
      setVoiceListening(false);
      setVoiceStarting(false);
      setVoiceFinishing(false);
    };
    window.addEventListener("pageshow",resetRestoredOrderForm);
    return()=>window.removeEventListener("pageshow",resetRestoredOrderForm);
  },[]);

  function startOrder(tierValue:(typeof entryTiers)[number]["value"]="EXPERIENCE") {
    if(!idempotencyKey)setIdempotencyKey(crypto.randomUUID());
    setSelectedTierValue(tierValue);
    setOpen(true);
  }

  function closeOrder(){
    streamingAsrRef.current?.cancel();
    streamingAsrRef.current=null;
    setVoiceListening(false);
    setVoiceStarting(false);
    setVoiceFinishing(false);
    setOpen(false);
  }

  async function toggleVoiceInput(){
    ideaTextareaRef.current?.focus({preventScroll:true});
    if(voiceListening){
      setVoiceListening(false);
      setVoiceStarting(false);
      setVoiceFinishing(true);
      setVoiceMessage("录音已停止，正在整理最后一句……");
      streamingAsrRef.current?.stop();
      return;
    }
    if(voiceStarting||voiceFinishing)return;
    if(!streamingAsrSupported()){setVoiceMessage("当前环境无法使用语音录入，请确认已通过 HTTPS 打开，并允许浏览器访问麦克风。");return;}
    setVoiceStarting(true);
    setVoiceFinishing(false);
    setVoiceMessage("正在请求麦克风权限……");
    voiceBaseIdeaRef.current=idea;
    const asr=new StreamingAsr();
    streamingAsrRef.current=asr;
    try{
      await asr.start({
        onPartial:(text)=>{
          if(streamingAsrRef.current!==asr)return;
          if(text.trim())setIdea(joinSpeechText(voiceBaseIdeaRef.current,text));
          setVoiceMessage("正在听，文字会边说边出现在输入框里……");
        },
        onFinal:(text)=>{
          if(streamingAsrRef.current!==asr)return;
          if(text.trim())setIdea(joinSpeechText(voiceBaseIdeaRef.current,text));
          streamingAsrRef.current=null;
          setVoiceStarting(false);
          setVoiceListening(false);
          setVoiceFinishing(false);
          setVoiceMessage(text.trim()?"录音已停止，识别到的内容已保留。":"没有听清内容，请靠近麦克风后重试。");
          ideaTextareaRef.current?.focus({preventScroll:true});
        },
        onError:(message)=>{
          if(streamingAsrRef.current!==asr)return;
          streamingAsrRef.current=null;
          setVoiceStarting(false);
          setVoiceListening(false);
          setVoiceFinishing(false);
          setVoiceMessage(message);
          ideaTextareaRef.current?.focus({preventScroll:true});
        },
      });
      if(streamingAsrRef.current!==asr)return;
      setVoiceStarting(false);
      setVoiceListening(true);
      setVoiceMessage("正在听，直接说话就可以，文字会同步出现……");
    }catch(permissionError){
      if(streamingAsrRef.current===asr)streamingAsrRef.current=null;
      asr.cancel();
      const name=permissionError instanceof DOMException?permissionError.name:"";
      setVoiceStarting(false);
      setVoiceListening(false);
      setVoiceFinishing(false);
      setVoiceMessage(name==="NotFoundError"?"没有检测到可用的麦克风，请检查设备后重试。":"没有获得麦克风权限，请在浏览器地址栏允许麦克风后重试。");
    }
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData=new FormData(event.currentTarget);
    const files=formData.getAll("files").filter((entry):entry is File=>entry instanceof File&&entry.size>0);
    const totalFileBytes=files.reduce((total,file)=>total+file.size,0);
    if(files.length>3){setError("补充资料最多上传 3 个文件");return;}
    if(files.some((file)=>file.size>5*1024*1024)){setError("单个文件不能超过 5MB，请压缩或拆分后再上传");return;}
    if(totalFileBytes>10*1024*1024){setError("全部补充资料合计不能超过 10MB");return;}
    setSubmitting(true);
    setError("");
    try {
      const response = await adaptiveFetch("/api/orders", { method: "POST", body: formData });
      const result = await response.json() as { paymentUrl?: string; error?: string };
      if (!response.ok || !result.paymentUrl) throw new Error(result.error || "提交失败，请稍后重试");
      closeOrder();
      setSubmitting(false);
      setIdempotencyKey("");
      window.location.assign(result.paymentUrl);
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : "提交失败，请稍后重试");
      setSubmitting(false);
    }
  }

  return (
    <main className="new-site">
      <header className="new-header">
        <a className="new-brand" href="#top" aria-label="5656AI 网站开发首页"><Brand/></a>
        <nav><a href="#cases">基础模板</a><a href="#service">交付内容</a><a href="#compare">流程对比</a><a href="#steps">怎么合作</a><a href="/account">找回订单</a></nav>
        <button type="button" onClick={()=>startOrder()}>开始制作页面</button>
      </header>

      <section className="new-hero" id="top">
        <div className="new-hero-copy">
          <div className="new-badge"><span>低成本页面体验</span> 先验证想法，再决定是否正式开发</div>
          <h1>有一个网站或系统的想法？<br /><em>先把想法做成看得见的页面。</em></h1>
          <p>你只要说清楚想解决什么问题。我们先交付 1–3 套不同的首页或核心工作台方案、对应源码和开发规划，让你用实际结果比较方向。</p>
          <div className="new-actions"><button type="button" onClick={()=>startOrder()}>开始制作页面</button><a href={featuredShowcase?.orderUrl||"#cases"} target={featuredShowcase?"_blank":undefined} rel={featuredShowcase?"noreferrer":undefined}>{featuredShowcase?"查看完整交付示例":"看看常见需求"} <span>{featuredShowcase?"↗":"↓"}</span></a></div>
          <ul><li>通常 15–60 分钟</li><li>每套都含前端源码</li><li>一次可看 1–3 套方案</li></ul>
        </div>

        <a className="result-example hero-showcase" href={featuredShowcase?.orderUrl||"#cases"} target={featuredShowcase?"_blank":undefined} rel={featuredShowcase?"noreferrer":undefined} aria-label="在新页面查看完整交付示例">
          <div className="result-top"><span>完整页面交付示例</span><small>{featuredShowcase?"看看客户实际会收到什么":"示范订单审核中"} ↗</small></div>
          <div className="result-project"><div className="result-logo">示</div><div><small>{featuredShowcase?.category||"门店经营系统"}</small><b>{featuredShowcase?.title||"宠物门店在线预约系统"}</b></div></div>
          {featuredShowcase?<div className="result-live-preview"><iframe src={featuredShowcase.previewUrl} title={`${featuredShowcase.title}真实页面预览`} sandbox="allow-scripts" tabIndex={-1}/></div>:<div className="result-preview">
            <div className="preview-nav"><i /><span /><span /><b /></div>
            <div className="preview-copy"><small>预约宠物护理服务</small><b>让每一次<br />照顾更安心</b><p>选择服务和时间，到店无需等待</p><span className="preview-action">立即预约</span></div>
            <div className="preview-list"><span>今日可约</span><b>洗护套餐</b><small>10:30　14:00　16:30</small></div>
          </div>}
          <div className="result-summary">{featuredShowcase?<><div><small>订单类型</small><b>页面体验</b></div><div><small>交付内容</small><b>真实页面</b></div><div><small>点击查看</small><b>完整订单</b></div></>:<><div><small>建议页面</small><b>6 个</b></div><div><small>核心功能</small><b>8 项</b></div><div><small>预计工时</small><b>32–46 小时</b></div></>}</div>
        </a>
      </section>

      <section className="cases-section" id="cases">
        <header className="simple-heading"><div><span>基础模板库 · 标准化案例</span><h2>每个案例，<br />都完整做过一遍。</h2></div><p>不是界面示意图。以下 6 个案例都按真实订单流程完成页面、源码、功能规划和报价，再经过统一质量审核。</p></header>
        <div className={`case-stage stage-${activeCase.tone}`} onMouseEnter={()=>setCasePaused(true)} onMouseLeave={()=>setCasePaused(false)} onFocusCapture={()=>setCasePaused(true)} onBlurCapture={(event)=>{if(!event.currentTarget.contains(event.relatedTarget))setCasePaused(false)}}>
          <div className="case-copy"><span><i>{String(caseIndex+1).padStart(2,"0")}</i> {activeCase.type}</span><h3>{activeCase.title}</h3><p>{activeCase.problem}</p><div className="case-includes"><small>页面包含</small><ul>{activeCase.tags.map((tag)=><li key={tag}>{tag}</li>)}</ul></div><div className="case-metrics">{activeCase.metrics.map((metric,index)=><div key={metric}><b>{metric}</b><small>{["内容规模","核心能力","业务结果"][index]}</small></div>)}</div><small className="case-note">{activeCase.note}</small><div className="case-actions"><a href={activeCase.orderUrl} target="_blank" rel="noreferrer">查看完整示范订单 <span>↗</span></a></div></div>
          <div className="case-canvas" key={activeCase.key}><div className="case-canvas-label"><span>STANDARDIZED DELIVERY</span><b>完整页面制作 · 统一质量审核</b></div><StandardCasePreview item={activeCase}/></div>
        </div>
        <div className="case-picker" aria-label="六个基础模板">
          {cases.map((item,index)=><button type="button" className={`${index===caseIndex?"active ":""}picker-${item.tone}`} onClick={()=>setCaseIndex(index)} aria-current={index===caseIndex?"true":undefined} key={item.title}><span>{String(index+1).padStart(2,"0")}</span><div><small>{item.type}</small><b>{item.title}</b></div><i>→</i></button>)}
        </div>
      </section>

      <section className="delivery-section" id="service">
        <header className="delivery-heading">
          <div><span>DELIVERY / 三方案优选</span><h2>不是同一页换三次颜色，<br />是真正不同的三套方向。</h2><p>把结构、内容重点和视觉风格拉开差异，先比较，再决定正式开发走哪条路。</p></div>
          <aside><small>三方案优选</small><strong><sup>¥</sup>7.9</strong><span>一次付费 · 无自动续费</span><button type="button" onClick={()=>startOrder("EXPERIENCE")}>开始制作页面 <b>→</b></button></aside>
        </header>
        <div className="output-grid clean-output">{outputs.map((item,index) => <article key={item.title}><div><span>{item.icon}</span><i>0{index+1}</i></div><h3>{item.title}</h3><p>{item.copy}</p><small>本次交付包含</small></article>)}</div>
        <div className="delivery-boundary"><div><i>界</i><div><b>范围提前说清楚</b><span>按所选套餐交付 1–3 套首页或核心工作台方案，以及每套对应的可下载前端源码；不等于完整网站、后台、数据库或上线部署。</span></div></div><a href="#faq">查看交付边界与常见问题 <span>→</span></a></div>
      </section>

      <section className="compare-section" id="compare">
        <header className="compare-heading"><div><span>WORKFLOW / 体验流程</span><h2>先看到结果，<br /><em>再决定要不要继续。</em></h2></div><p>不让一份正式报价成为合作的起点。先用一次真实交付，把最难判断的理解力、审美和执行力摆到你面前。</p></header>
        <div className="compare-showdown">
          <article className="compare-path traditional">
            <header><span>常见方式</span><small>TRADITIONAL</small></header>
            <ol>
              <li><i>01</i><div><small>开始方式</small><b>先沟通范围与正式报价</b></div></li>
              <li><i>02</i><div><small>看到页面</small><b>立项后才逐步看到结果</b></div></li>
              <li><i>03</i><div><small>方向偏差</small><b>进入项目修改与协调流程</b></div></li>
              <li><i>04</i><div><small>合作决定</small><b>一开始就承担完整项目成本</b></div></li>
            </ol>
          </article>
          <div className="compare-shift" aria-hidden="true"><span>把决定<br />放到结果之后</span><b>→</b></div>
          <article className="compare-path ours">
            <header><span>5656AI 体验流程</span><small>RESULT FIRST</small></header>
            <div className="compare-price"><small>一次低成本验证</small><strong><sup>¥</sup>7.9</strong><em>一次看 3 套首页方案</em></div>
            <ol>
              <li><i>01</i><div><small>第一次看到页面</small><b>通常 15–60 分钟</b></div></li>
              <li><i>02</i><div><small>不同方向怎么选</small><b>3 套方案放在一起比较</b></div></li>
              <li><i>03</i><div><small>继续合作</small><b>看过真实交付后再决定</b></div></li>
            </ol>
            <button type="button" onClick={()=>startOrder()}>开始制作页面 <span>→</span></button>
          </article>
        </div>
        <div className="why-strip premium"><span>成熟自动化制作</span><i/><span>交付前基础检查</span><i/><span>技术人员直接对接</span><i/><span>没有平台撮合成本</span></div>
      </section>

      <section className="steps-section" id="steps">
        <div className="new-section-head compact"><span>首页方案体验</span><h2>看 1 套、对比 2 套，或者一次优选 3 套。</h2><p>同一个需求，做出不同结构与视觉方向的成品首页，放在一起更容易选。每套均包含可下载的对应前端源码；每笔订单都会分配一个专属付款尾数。</p></div>
        <div className="tier-compare first-step plan-menu">{entryTiers.map((tier,index)=><article className={tier.value==="EXPERIENCE"?"basic featured":"basic"} key={tier.value}><div className="plan-count-badge" aria-hidden="true"><b>{index+1}</b><span>套首页方案</span></div><small>{tier.tag}</small><strong>{tier.price}</strong><h3>{tier.name}</h3><p>{tier.copy}</p><ul>{tier.items.map((item)=><li key={item}>{item}</li>)}</ul><em>{tier.note}</em><button type="button" onClick={()=>startOrder(tier.value)}>选择「{tier.name}」 →</button></article>)}</div>
      </section>

      <section className="faq-section" id="faq"><div><span>常见问题</span><h2>下单之前，<br />再确认几件事。</h2></div><div className="faq-list">{faqs.map(([question, answer], index) => <details key={question} open={index === 0}><summary>{question}<span>＋</span></summary><p>{answer}</p></details>)}</div></section>

      <section className="new-cta"><div><span>想法准备好了吗？</span><h2>先做出首页，再决定正式开发。</h2><p>选择 1、2 或 3 套方案，每套均包含对应前端源码；一次购买，不会自动产生后续费用。</p></div><button type="button" onClick={()=>startOrder()}>开始制作页面 <span>→</span></button></section>

      <footer className="new-footer"><a className="new-brand inverse" href="#top"><Brand/></a><p>网站、企业内部系统与效率工具的定制开发。</p><div><a href="#cases">基础模板</a><a href="#service">交付内容</a><a href="#compare">流程对比</a><a href="/account">找回订单</a></div><small>© 2026 5656AI · web.5656ai.com</small></footer>

      {open && <div className="new-modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && closeOrder()}>
        <section className="new-order-modal" role="dialog" aria-modal="true" aria-labelledby="order-title">
          <button className="new-modal-close" type="button" onClick={closeOrder} aria-label="关闭">×</button>
          <header><div><span>第一步 · 小额验证合作</span><h2 id="order-title">说说你想做什么</h2><p>先提交需求，下一页再扫码付款。</p></div><b>{selectedTier.price}<small>{selectedTier.name}</small></b></header>
          <form onSubmit={submit} className="new-idea-form">
            <input type="hidden" name="serviceTier" value={selectedTier.value} />
            <input type="hidden" name="idempotencyKey" value={idempotencyKey} />
            <div className="modal-plan-menu" aria-label="选择首页方案套餐">{entryTiers.map((tier,index)=><button type="button" className={selectedTier.value===tier.value?"selected":""} aria-pressed={selectedTier.value===tier.value} onClick={()=>setSelectedTierValue(tier.value)} key={tier.value}><i>{index+1}</i><span><small>{tier.tag}</small><b>{tier.name}</b><em>{tier.copy}</em></span><strong>{tier.price}</strong></button>)}</div>
            <div className="entry-summary"><div><span>本次交付</span><b>{selectedTier.copy}</b></div><ul>{selectedTier.items.map((item)=><li key={item}>{item}</li>)}</ul><small>提交后会摇出本单专属付款尾数；请按付款页金额原样支付。</small></div>
            <div className="new-field-row"><label><span>怎么称呼你 <em>选填</em></span><input name="customerName" maxLength={40} placeholder="方便我们称呼你" /></label><label><span>手机号 <em>选填</em></span><input name="mobile" inputMode="tel" pattern="1[0-9]{10}" maxLength={11} placeholder="需要电话沟通时填写" /></label></div>
            <label><span>邮箱 *</span><input name="email" type="email" required maxLength={180} autoComplete="email" placeholder="用于接收订单链接和免密找回，请确认填写正确"/><small>关闭页面也没关系：订单链接会发到邮箱，之后可凭邮箱一键登录。</small></label>
            <label><span>微信号 <em>选填</em></span><input name="wechat" maxLength={80} placeholder="方便微信沟通时填写" /></label>
            <label className="idea-input"><span>说说你的大体想法 *</span><div className={voiceListening?"idea-textarea-wrap listening":"idea-textarea-wrap"}><textarea ref={ideaTextareaRef} name="idea" required minLength={20} maxLength={2000} rows={6} value={idea} onChange={(event)=>setIdea(event.target.value)} placeholder="不用写得非常详细。例如：我开了一家宠物店，想先设计一个方便客户了解服务和预约的首页……" aria-describedby="idea-help"/><button type="button" disabled={voiceStarting||voiceFinishing} className={voiceListening?"listening":""} onClick={toggleVoiceInput} aria-pressed={voiceListening}><i>{voiceListening?"■":"●"}</i>{voiceStarting?"正在连接…":voiceFinishing?"正在整理…":voiceListening?"停止录音":"语音录入"}</button></div><small id="idea-help" className="idea-help">写清楚面向谁、想解决什么问题即可，我们会根据大体思路先设计首页。<b>{idea.length} / 2000 字</b></small>{voiceMessage&&<small aria-live="polite" className={voiceListening?"voice-status active":"voice-status"}>{voiceMessage}</small>}</label>
            <label><span>希望有哪些功能</span><textarea name="features" maxLength={2000} rows={3} placeholder="不知道可以不填，例如：预约、商品展示、客户管理、订单看板。我们会让不同方案围绕同一需求呈现不同页面方向。" /></label>
            <label><span>参考网站 / 模板 <em>选填</em></span><input name="references" maxLength={1000} placeholder="有喜欢的页面可以粘贴网址，没有也可以不填" /></label>
            <label className="new-file-field"><span>有参考资料？可以先上传 <em>选填</em></span><input name="files" type="file" multiple accept=".pdf,.doc,.docx,.txt,.jpg,.jpeg,.png,.zip" /><small>支持需求文档、截图、Logo 和参考图；最多 3 个，单个不超过 5MB、合计不超过 10MB。暂时没有也可以直接提交。</small></label>
            <label className="new-consent"><input name="accepted" type="checkbox" required /><span>我已了解「{selectedTier.name}」交付范围：{selectedTier.copy}；{selectedTier.note}。本次不是完整网站或系统，并同意为订单交付和找回处理所提交的信息。</span></label>
            {error && <p className="new-form-error" role="alert">{error}</p>}
            <button className="new-form-submit" type="submit" disabled={submitting}>{submitting ? "正在创建体验订单…" : `创建 ${selectedTier.price} ${selectedTier.name}订单`}<span>→</span></button>
          </form>
        </section>
      </div>}
    </main>
  );
}
