import type{Metadata}from"next";import{requireOperationsAdminPath}from"@/lib/admin-route";import"./web-admin.css";
export const metadata:Metadata={title:"网站业务后台 | 5656AI",robots:{index:false,follow:false,noarchive:true,nosnippet:true}};
export default async function Layout({children,params}:{children:React.ReactNode;params:Promise<{key:string}>}){requireOperationsAdminPath((await params).key);return children;}
