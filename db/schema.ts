import { sql } from "drizzle-orm";
import { index, integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

export const orders = sqliteTable("orders", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  orderNo: text("order_no").notNull().unique(),
  publicToken: text("public_token").notNull().unique(),
  status: text("status").notNull().default("PENDING"),
  projectType: text("project_type").notNull(),
  amountCents: integer("amount_cents").notNull(),
  paymentSlot: integer("payment_slot"),
  customerName: text("customer_name").notNull(),
  mobile: text("mobile").notNull(),
  wechat: text("wechat"),
  idea: text("idea").notNull(),
  features: text("features"),
  referenceSites: text("reference_sites"),
  deadline: text("deadline"),
  tradeNo: text("trade_no"),
  jobStage: text("job_stage").notNull().default("AWAITING_PAYMENT"),
  workerId: text("worker_id"),
  leaseHash: text("lease_hash"),
  leaseUntil: text("lease_until"),
  attempts: integer("attempts").notNull().default(0),
  failureReason: text("failure_reason"),
  previewKey: text("preview_key"),
  proposalJson: text("proposal_json"),
  decision: text("decision"),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
  expiresAt: text("expires_at").notNull(),
  paidAt: text("paid_at"),
  deliveredAt: text("delivered_at"),
  updatedAt: text("updated_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [
  uniqueIndex("orders_payment_slot_unique").on(table.paymentSlot),
  index("orders_status_created_idx").on(table.status, table.createdAt),
  index("orders_job_stage_created_idx").on(table.jobStage, table.createdAt),
]);

export const orderFiles = sqliteTable("order_files", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  orderId: integer("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
  objectKey: text("object_key").notNull().unique(),
  originalName: text("original_name").notNull(),
  contentType: text("content_type").notNull(),
  sizeBytes: integer("size_bytes").notNull(),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [index("order_files_order_idx").on(table.orderId)]);

export const orderFeedback = sqliteTable("order_feedback", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  orderId: integer("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
  message: text("message").notNull(),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
}, (table) => [index("order_feedback_order_idx").on(table.orderId)]);
