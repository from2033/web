import type { Metadata } from "next";
import { HomeExperience } from "./home-experience";

export const metadata: Metadata = {
  title: { absolute: "企业网站建设与管理系统定制开发｜5656AI" },
  description: "提供企业网站建设、CRM客户管理、OA审批、生产进度和预约会员系统定制开发。3.9元起，一次查看1–3套不同的首页或核心工作台方案。",
  alternates: { canonical: "/" },
  robots:{index:true,follow:true,"max-image-preview":"large"},
};

export default function Home() {
  const structuredData={"@context":"https://schema.org","@graph":[{"@type":"Organization","@id":"https://web.5656ai.com/#organization",name:"5656AI",url:"https://web.5656ai.com",logo:"https://web.5656ai.com/favicon.svg",description:"企业网站建设与管理系统定制开发服务"},{"@type":"WebSite","@id":"https://web.5656ai.com/#website",url:"https://web.5656ai.com",name:"5656AI 网站与系统定制",publisher:{"@id":"https://web.5656ai.com/#organization"}},{"@type":"Service",name:"企业网站建设与管理系统定制开发",provider:{"@id":"https://web.5656ai.com/#organization"},areaServed:"CN",serviceType:["企业网站建设","CRM系统定制","OA审批系统开发","生产管理系统开发","预约会员系统开发"]}]};
  return <><script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(structuredData)}}/><HomeExperience /></>;
}
