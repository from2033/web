import type { Metadata } from "next";
import "./globals.css";
import "./redesign.css";
import "./order-redesign.css";
import "./account/account.css";
import "./guides/guides.css";
import "./guides/faq.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://web.5656ai.com"),
  title: { default: "5656AI 企业网站建设与管理系统定制开发", template: "%s｜5656AI" },
  description: "提供企业网站建设、CRM、OA审批、生产进度与预约会员等管理系统定制开发，3.9元起一次查看1–3套不同首页或核心工作台方案。",
  icons: { icon: "/favicon.svg", shortcut: "/favicon.svg" },
  ...(process.env.BAIDU_SITE_VERIFICATION?{verification:{other:{"baidu-site-verification":process.env.BAIDU_SITE_VERIFICATION}}}:{}),
  openGraph: {
    title: "低成本把想法变成看得见的页面",
    description: "大模型负责提效，真实技术人员负责结果。",
    type: "website",
    locale: "zh_CN",
    siteName: "5656AI 网站开发",
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="zh-CN"><body>{children}</body></html>;
}
