import { NextResponse } from "next/server";
import { isWorker } from "@/lib/codex-worker-auth";
import { bindings, ensureSchema, type OrderFileRow, type OrderRow } from "@/lib/order-store";

const TEST_CUSTOMER = "全链路测试";
const TEST_PREFIX = "[E2E TEST]";

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await isWorker(request))) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  await ensureSchema();
  const { id } = await params;
  const { DB, UPLOADS } = bindings();
  const order = await DB.prepare("SELECT * FROM orders WHERE id=?").bind(id).first<OrderRow>();
  if (!order) return NextResponse.json({ error: "not_found" }, { status: 404 });
  if (order.customer_name !== TEST_CUSTOMER || !order.idea.startsWith(TEST_PREFIX)) {
    return NextResponse.json({ error: "not_a_test_order" }, { status: 409 });
  }

  const files = await DB.prepare("SELECT object_key FROM order_files WHERE order_id=?").bind(id).all<Pick<OrderFileRow, "object_key">>();
  const keys = files.results.map((file) => file.object_key);
  if (order.preview_key) keys.push(order.preview_key);
  if (order.artifact_key) keys.push(order.artifact_key);
  await Promise.all(keys.map((key) => UPLOADS.delete(key)));
  await DB.prepare("DELETE FROM order_files WHERE order_id=?").bind(id).run();
  await DB.prepare("DELETE FROM orders WHERE id=?").bind(id).run();
  return NextResponse.json({ ok: true });
}
