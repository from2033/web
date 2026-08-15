import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getShowcaseCatalogItem, showcaseCatalog } from "@/lib/showcase-catalog";
import styles from "./case-page.module.css";

type PageProps = {
  params: Promise<{slug:string}>;
  searchParams: Promise<Record<string,string|string[]|undefined>>;
};

function cleanSource(value:string|string[]|undefined,fallback:string){
  const text=Array.isArray(value)?value[0]:value;
  return text&&/^[a-z0-9_-]{1,50}$/i.test(text)?text:fallback;
}

export async function generateMetadata({params}:PageProps):Promise<Metadata>{
  const {slug}=await params;
  const item=getShowcaseCatalogItem(slug);
  if(!item)return {title:"案例未找到",robots:{index:false,follow:false}};
  return {
    title:item.title,
    description:`${item.summary} 这是5656AI制作的虚构品牌演示案例，用于展示网站与系统方案。`,
    alternates:{canonical:`/cases/${item.slug}`},
    robots:{index:true,follow:true,"max-image-preview":"large"},
    openGraph:{title:item.title,description:item.summary,type:"website",url:`/cases/${item.slug}`},
  };
}

export function generateStaticParams(){
  return showcaseCatalog.map(item=>({slug:item.slug}));
}

export default async function ShowcaseCasePage({params,searchParams}:PageProps){
  const [{slug},query]=await Promise.all([params,searchParams]);
  const item=getShowcaseCatalogItem(slug);
  if(!item)notFound();
  const source=cleanSource(query.utm_source,"case-page");
  const medium=cleanSource(query.utm_medium,"case");
  const campaign=cleanSource(query.utm_campaign,item.slug);
  const homeQuery=new URLSearchParams({utm_source:source,utm_medium:medium,utm_campaign:campaign});
  const startUrl=`/?${homeQuery.toString()}#top`;
  const structuredData={
    "@context":"https://schema.org",
    "@type":"CreativeWork",
    name:item.title,
    description:item.summary,
    url:`https://web.5656ai.com/cases/${item.slug}`,
    creator:{"@type":"Organization",name:"5656AI"},
    isBasedOn:"虚构品牌与演示数据",
  };
  return <main className={styles.page}>
    <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(structuredData)}}/>
    <header className={styles.header}>
      <Link href="/" className={styles.brand}><b>5656<span>AI</span></b><i/><small>网站与系统案例</small></Link>
      <Link href="/" className={styles.home}>返回服务首页 →</Link>
    </header>
    <section className={styles.hero}>
      <div className={styles.copy}>
        <span className={styles.eyebrow}>演示案例 · 非真实客户项目</span>
        <h1>{item.title}</h1>
        <p>{item.summary}</p>
        <div className={styles.facts}>
          <div><small>案例类型</small><b>{item.category}</b></div>
          <div><small>交付形态</small><b>核心页面原型</b></div>
          <div><small>内容性质</small><b>虚构品牌演示</b></div>
        </div>
        <div className={styles.actions}>
          <Link href={startUrl} className={styles.primary}>提交你的页面想法 →</Link>
          <a href={item.orderUrl} className={styles.secondary}>查看完整交付说明</a>
        </div>
        <p className={styles.notice}>页面中的品牌、姓名、金额、订单和经营数据均为演示内容，不对应真实客户或真实经营结果。</p>
      </div>
      <div className={styles.previewShell}>
        <div className={styles.previewTop}><i/><i/><i/><span>5656AI 页面演示预览</span></div>
        <iframe src={item.previewUrl} title={`${item.title}演示页面`} sandbox="allow-scripts" loading="eager"/>
      </div>
    </section>
    <div className={styles.body}>
      <section className={styles.section}>
        <header><span>HOW TO READ</span><h2>这个案例展示什么</h2></header>
        <div className={styles.sectionContent}>
          <article><small>01</small><h3>问题如何被组织</h3><p>先把目标用户、业务痛点和核心任务整理清楚，再决定首屏与工作台的信息顺序。</p></article>
          <article><small>02</small><h3>页面如何形成方案</h3><p>通过完整页面而不是零散组件，让布局、内容层级、状态和操作形成一致体验。</p></article>
          <article><small>03</small><h3>正式开发还缺什么</h3><p>演示原型用于验证方向；正式项目仍需确认真实素材、业务规则、数据接口、权限与验收范围。</p></article>
        </div>
      </section>
      <section className={styles.cta}>
        <div><h2>先看见页面，再决定是否继续。</h2><p>说清楚面向谁、想解决什么问题，就可以先制作首页或核心工作台方案。</p></div>
        <Link href={startUrl}>开始制作页面 →</Link>
      </section>
    </div>
    <footer className={styles.footer}><b>5656AI 网站与系统定制</b><span>本页为演示案例，不构成真实客户背书、经营承诺或正式项目报价。</span></footer>
  </main>;
}
