import type { Metadata } from "next";
import { HomeExperience } from "./home-experience";

export const metadata: Metadata = {
  title: { absolute: "5656AI 网站开发｜1元把想法变成看得见的页面" },
  description: "提交网站或系统想法，1元获得核心页面原型、需求理解、功能规划、预计工时与初步报价。满意后再决定是否继续开发。",
  alternates: { canonical: "/" },
};

export default function Home() {
  return <HomeExperience />;
}
