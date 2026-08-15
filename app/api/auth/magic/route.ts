import { NextResponse } from "next/server";
import { createEmailToken,verifyEmailToken } from "@/lib/email-auth";
import { isOperationsAdminEmail } from "@/lib/admin-auth";
import { operationsAdminBasePath } from "@/lib/admin-route";
export async function GET(request:Request){const url=new URL(request.url);const origin=process.env.APP_URL||url.origin;const payload=await verifyEmailToken(url.searchParams.get("token")||"","magic");if(!payload)return NextResponse.redirect(new URL("/account?error=invalid",origin));const admin=isOperationsAdminEmail(payload.email);const maxAge=admin?8*60*60:90*24*60*60;const session=await createEmailToken(payload.email,"session",maxAge);const destination=admin?operationsAdminBasePath():"/account";const response=NextResponse.redirect(new URL(destination,origin));response.cookies.set("web_session",session,{httpOnly:true,secure:true,sameSite:admin?"strict":"lax",path:"/",maxAge});return response;}
