import { NextResponse } from "next/server";
import { bindings, ensureSchema } from "@/lib/order-store";

type ShowcaseRow={public_token:string;showcase_slug:string;showcase_title:string;showcase_category:string;showcase_summary:string;delivered_at:string;showcase_priority:number};
export async function GET(){
  await ensureSchema();const {DB}=bindings();
  const rows=await DB.prepare("SELECT public_token,showcase_slug,showcase_title,showcase_category,showcase_summary,delivered_at,showcase_priority FROM orders WHERE is_showcase=1 AND showcase_published=1 AND status='PROPOSAL_READY' AND preview_key IS NOT NULL ORDER BY showcase_priority DESC,delivered_at DESC LIMIT 20").all<ShowcaseRow>();
  return NextResponse.json({items:rows.results.map((row)=>({slug:row.showcase_slug,title:row.showcase_title,category:row.showcase_category,summary:row.showcase_summary,orderUrl:`/order/${row.public_token}`,previewUrl:`/api/orders/${row.public_token}/preview`,deliveredAt:row.delivered_at}))},{headers:{"cache-control":"public, max-age=60, stale-while-revalidate=300"}});
}
