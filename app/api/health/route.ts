import { NextResponse } from "next/server";
import { bindings } from "@/lib/order-store";

export async function GET() {
  const result:{database:boolean;objects:boolean;databaseError?:string;objectsError?:string;manualPaymentReview?:{active:boolean;pendingCount:number;actionableCount:number;needsAdminCount:number;oldestUpdatedAt:string|null}}={database:false,objects:false};
  try {
    const {DB}=bindings();
    result.database=await DB.health();
    const review=await DB.prepare(`SELECT
      COUNT(*) FILTER (WHERE payment_diagnostic_status IN ('WAITING','CHECKING','RETRYING','NEEDS_ADMIN'))::int AS pending_count,
      COUNT(*) FILTER (WHERE payment_diagnostic_status IN ('WAITING','CHECKING','RETRYING'))::int AS actionable_count,
      COUNT(*) FILTER (WHERE payment_diagnostic_status='NEEDS_ADMIN')::int AS needs_admin_count,
      MIN(payment_diagnostic_updated_at) FILTER (WHERE payment_diagnostic_status IN ('WAITING','CHECKING','RETRYING','NEEDS_ADMIN')) AS oldest_updated_at
      FROM orders`).first<{pending_count:number;actionable_count:number;needs_admin_count:number;oldest_updated_at:string|null}>();
    result.manualPaymentReview={active:Number(review?.pending_count||0)>0,pendingCount:Number(review?.pending_count||0),actionableCount:Number(review?.actionable_count||0),needsAdminCount:Number(review?.needs_admin_count||0),oldestUpdatedAt:review?.oldest_updated_at||null};
  } catch(error) {
    result.databaseError=(error as {code?:string;name?:string}).code||(error as Error).name||"database_error";
  }
  try {
    const {UPLOADS}=bindings();
    result.objects=await UPLOADS.health();
  } catch(error) {
    result.objectsError=(error as Error).message?.replace(/[^A-Z0-9_]/gi,"_")||"objects_error";
  }
  const ok=result.database&&result.objects;
  return NextResponse.json({ok,...result},{status:ok?200:503,headers:{"cache-control":"no-store"}});
}
