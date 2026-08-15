import type {MetadataRoute} from "next";
import {guides} from "@/lib/guides";

const baseUrl="https://web.5656ai.com";
export default function sitemap():MetadataRoute.Sitemap{return [
  {url:baseUrl,lastModified:new Date(),changeFrequency:"weekly",priority:1},
  {url:`${baseUrl}/guides`,lastModified:new Date(guides[0]?.updatedAt||"2026-07-23"),changeFrequency:"weekly",priority:.8},
  ...guides.map(article=>({url:`${baseUrl}/guides/${article.slug}`,lastModified:new Date(article.updatedAt),changeFrequency:"monthly" as const,priority:.7}))
]}
