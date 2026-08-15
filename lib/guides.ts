import publishedGuides from "@/content/guides/published.json";

export type GuideSection = {
  title: string;
  paragraphs: string[];
  points?: string[];
};

export type GuideFaq = {
  question: string;
  answer: string;
};

export type GuideSource = {
  title: string;
  url: string;
  publisher: string;
  accessedAt: string;
};

export type GuideArticle = {
  slug: string;
  title: string;
  description: string;
  category: "网站规划" | "系统定制" | "工时与报价" | "外包与交付" | "方案选型";
  primaryQuery: string;
  intent: "informational" | "comparison" | "commercial-investigation" | "implementation";
  keywords: string[];
  publishedAt: string;
  updatedAt: string;
  readingMinutes: number;
  directAnswer: string;
  takeaways: string[];
  sections: GuideSection[];
  faq: GuideFaq[];
  relatedSlugs: string[];
  sources: GuideSource[];
  qa: {
    reviewed: true;
    checks: string[];
    notes: string;
  };
};

export const guides = publishedGuides as GuideArticle[];
export const guideCategories = ["全部", "网站规划", "系统定制", "工时与报价", "外包与交付", "方案选型"] as const;

export function getGuide(slug: string) {
  return guides.find(guide => guide.slug === slug);
}

export function relatedGuides(article: GuideArticle, limit = 3) {
  const preferred = article.relatedSlugs
    .map(slug => guides.find(guide => guide.slug === slug))
    .filter((guide): guide is GuideArticle => Boolean(guide));
  const fallback = guides.filter(guide => guide.slug !== article.slug && !preferred.some(item => item.slug === guide.slug));
  return [...preferred, ...fallback].slice(0, limit);
}
