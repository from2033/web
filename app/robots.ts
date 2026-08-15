import type {MetadataRoute} from "next";

export default function robots():MetadataRoute.Robots{return {rules:{userAgent:"*",allow:"/",disallow:["/api/","/account","/admin","/sniper","/studio/","/order/"]},sitemap:"https://web.5656ai.com/sitemap.xml",host:"https://web.5656ai.com"}}
