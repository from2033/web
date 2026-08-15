import type { Metadata } from "next";
import Link from "next/link";
import { guideCategories, guides } from "@/lib/guides";

export const metadata: Metadata = {
  title: "网站建设与系统开发指南",
  description: "面向企业项目负责人的网站规划、系统定制、软件报价、方案选型与外包交付指南。",
  alternates: { canonical: "/guides" },
  robots: { index: true, follow: true }
};

export default function GuidesPage() {
  const graph = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "5656AI 网站建设与系统开发指南",
    url: "https://web.5656ai.com/guides",
    hasPart: guides.map(article => ({
      "@type": "Article",
      headline: article.title,
      url: `https://web.5656ai.com/guides/${article.slug}`
    }))
  };
  return (
    <main className="guide-site">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(graph) }} />
      <header className="guide-header">
        <Link href="/guides" className="guide-brand"><b>5656<span>AI</span></b><i /><span>开发指南</span></Link>
        <Link href="/" className="guide-home-link">返回服务首页 <b>→</b></Link>
      </header>
      <section className="guide-hero">
        <div><span>WEBSITE &amp; SYSTEM GUIDE</span><h1>把网站和系统开发，<br />讲得清清楚楚。</h1></div>
        <p>每篇只解决一个真实决策问题，提供可以执行的清单、方法和验收边界。内容通过统一质量门后才会发布。</p>
      </section>
      <nav className="guide-categories" aria-label="文章分类">
        {guideCategories.map(category => <a key={category} href={category === "全部" ? "#all" : `#${category}`}>{category}</a>)}
      </nav>
      <section className="guide-list" id="all">
        {guides.map((article, index) => (
          <article className={index === 0 ? "guide-card featured" : "guide-card"} key={article.slug} id={guides.findIndex(item => item.category === article.category) === index ? article.category : undefined}>
            <div className="guide-card-meta"><span>{article.category}</span><time>{article.updatedAt}</time></div>
            <h2><Link href={`/guides/${article.slug}`}>{article.title}</Link></h2>
            <p>{article.description}</p>
            <div className="guide-card-foot"><small>{article.readingMinutes} 分钟阅读</small><Link href={`/guides/${article.slug}`}>阅读全文 <b>→</b></Link></div>
          </article>
        ))}
      </section>
      <footer className="guide-footer"><b>5656AI 开发指南</b><span>内容用于需求判断与项目规划，实际工时和报价以确认后的范围为准。</span></footer>
    </main>
  );
}
