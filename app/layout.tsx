import type { Metadata } from "next";
import "./globals.css";
import "./redesign.css";
import "./order-redesign.css";
import "./account/account.css";

export const metadata: Metadata = {
  metadataBase: new URL("https://web.5656ai.com"),
  title: { default: "5656AI 网站开发", template: "%s｜5656AI 网站开发" },
  description: "1元需求体验：先看核心页面原型、功能规划与开发报价，再决定是否继续。",
  icons: { icon: "/favicon.svg", shortcut: "/favicon.svg" },
  openGraph: {
    title: "1元，把想法变成看得见的页面",
    description: "大模型负责提效，真实技术人员负责结果。",
    type: "website",
    locale: "zh_CN",
    siteName: "5656AI 网站开发",
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="zh-CN"><body>{children}</body></html>;
}
