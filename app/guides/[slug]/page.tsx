import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getGuide, guides, relatedGuides } from "@/lib/guides";

export function generateStaticParams() {
  return guides.map(article => ({ slug: article.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const article = getGuide(slug);
  if (!article) return { title: "文章未找到", robots: { index: false, follow: false } };
  return {
    title: article.title,
    description: article.description,
    keywords: article.keywords,
    alternates: { canonical: `/guides/${article.slug}` },
    robots: { index: true, follow: true, "max-image-preview": "large" },
    openGraph: { title: article.title, description: article.description, type: "article" }
  };
}

export default async function GuideArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const article = getGuide(slug);
  if (!article) notFound();
  const related = relatedGuides(article);
  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        headline: article.title,
        description: article.description,
        datePublished: article.publishedAt,
        dateModified: article.updatedAt,
        mainEntityOfPage: `https://web.5656ai.com/guides/${article.slug}`,
        author: { "@type": "Organization", name: "5656AI" },
        publisher: { "@type": "Organization", name: "5656AI", url: "https://web.5656ai.com" },
        keywords: article.keywords.join(",")
      },
      {
        "@type": "FAQPage",
        mainEntity: article.faq.map(item => ({
          "@type": "Question",
          name: item.question,
          acceptedAnswer: { "@type": "Answer", text: item.answer }
        }))
      }
    ]
  };
  return (
    <main className="guide-site article-site">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }} />
      <header className="guide-header">
        <Link href="/guides" className="guide-brand"><b>5656<span>AI</span></b><i /><span>开发指南</span></Link>
        <Link href="/" className="guide-home-link">返回服务首页 <b>→</b></Link>
      </header>
      <article className="guide-article">
        <nav className="article-breadcrumb"><Link href="/guides">开发指南</Link><span>/</span><span>{article.category}</span></nav>
        <header className="article-hero">
          <div className="article-meta"><span>{article.category}</span><time>{article.updatedAt} 更新</time><small>{article.readingMinutes} 分钟阅读</small></div>
          <h1>{article.title}</h1>
          <p>{article.directAnswer}</p>
        </header>
        <aside className="article-takeaways"><span>先看结论</span><ul>{article.takeaways.map(item => <li key={item}>{item}</li>)}</ul></aside>
        <div className="article-layout">
          <div className="article-content">
            {article.sections.map((section, index) => (
              <section key={section.title}>
                <small>{String(index + 1).padStart(2, "0")}</small>
                <h2>{section.title}</h2>
                {section.paragraphs.map(paragraph => <p key={paragraph}>{paragraph}</p>)}
                {section.points && <ul>{section.points.map(point => <li key={point}>{point}</li>)}</ul>}
              </section>
            ))}
          </div>
          <aside className="article-side">
            <div><span>本篇关键词</span>{article.keywords.map(keyword => <i key={keyword}>{keyword}</i>)}</div>
            <div className="article-boundary"><b>先验证，再投入完整项目</b><p>如果方向还不确定，可以先把一个核心页面做出来，看过结果再决定。</p><Link href="/">回到首页提交想法 <span>→</span></Link></div>
          </aside>
        </div>
        <section className="article-faq">
          <header><span>常见问题</span><h2>继续把边界问清楚</h2></header>
          <div>{article.faq.map(item => <details key={item.question}><summary>{item.question}</summary><p>{item.answer}</p></details>)}</div>
        </section>
      </article>
      <section className="related-guides"><header><span>继续阅读</span><h2>与这篇相关的指南</h2></header><div>{related.map(item => <article key={item.slug}><small>{item.category}</small><h3><Link href={`/guides/${item.slug}`}>{item.title}</Link></h3><Link href={`/guides/${item.slug}`}>阅读全文 →</Link></article>)}</div></section>
      <footer className="guide-footer"><b>5656AI 开发指南</b><span>文章提供判断框架，不用模糊承诺替代正式需求确认。</span></footer>
    </main>
  );
}
