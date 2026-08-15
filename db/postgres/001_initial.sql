CREATE TABLE IF NOT EXISTS orders (
  id BIGSERIAL PRIMARY KEY,
  parent_order_id BIGINT REFERENCES orders(id),
  is_showcase INTEGER NOT NULL DEFAULT 0,
  showcase_published INTEGER NOT NULL DEFAULT 0,
  showcase_slug TEXT,
  showcase_title TEXT,
  showcase_category TEXT,
  showcase_summary TEXT,
  showcase_priority INTEGER NOT NULL DEFAULT 0,
  order_no TEXT NOT NULL UNIQUE,
  public_token TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'PENDING',
  project_type TEXT NOT NULL,
  amount_cents INTEGER NOT NULL,
  payment_slot INTEGER,
  payment_intent_id TEXT,
  idempotency_key TEXT,
  customer_name TEXT NOT NULL,
  mobile TEXT NOT NULL,
  wechat TEXT,
  email TEXT,
  service_tier TEXT NOT NULL DEFAULT 'EXPERIENCE',
  idea TEXT NOT NULL,
  features TEXT,
  reference_sites TEXT,
  deadline TEXT,
  trade_no TEXT,
  manual_trade_no TEXT,
  payment_diagnostic_status TEXT NOT NULL DEFAULT 'NONE'
    CHECK (payment_diagnostic_status IN ('NONE','WAITING','CHECKING','RETRYING','RECOVERED','NEEDS_ADMIN')),
  payment_diagnostic_message TEXT,
  payment_diagnostic_updated_at TIMESTAMPTZ,
  job_stage TEXT NOT NULL DEFAULT 'AWAITING_PAYMENT',
  worker_id TEXT,
  lease_hash TEXT,
  lease_until TIMESTAMPTZ,
  attempts INTEGER NOT NULL DEFAULT 0,
  failure_reason TEXT,
  preview_key TEXT,
  artifact_key TEXT,
  proposal_json TEXT,
  decision TEXT,
  contact_mobile TEXT,
  contact_requested_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expires_at TIMESTAMPTZ NOT NULL,
  paid_at TIMESTAMPTZ,
  delivered_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX IF NOT EXISTS orders_payment_slot_unique
  ON orders(payment_slot) WHERE payment_slot IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS orders_payment_intent_unique
  ON orders(payment_intent_id) WHERE payment_intent_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS orders_idempotency_key_unique
  ON orders(idempotency_key) WHERE idempotency_key IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS orders_showcase_slug_idx
  ON orders(showcase_slug) WHERE showcase_slug IS NOT NULL;
CREATE INDEX IF NOT EXISTS orders_status_created_idx ON orders(status,created_at);
CREATE INDEX IF NOT EXISTS orders_job_stage_created_idx ON orders(job_stage,created_at);
CREATE INDEX IF NOT EXISTS orders_email_created_idx ON orders(email,created_at);

CREATE TABLE IF NOT EXISTS order_files (
  id BIGSERIAL PRIMARY KEY,
  order_id BIGINT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  object_key TEXT NOT NULL UNIQUE,
  original_name TEXT NOT NULL,
  content_type TEXT NOT NULL,
  size_bytes BIGINT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS order_files_order_idx ON order_files(order_id);

CREATE TABLE IF NOT EXISTS order_feedback (
  id BIGSERIAL PRIMARY KEY,
  order_id BIGINT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  message TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS order_feedback_order_idx ON order_feedback(order_id);

CREATE TABLE IF NOT EXISTS email_login_requests (
  email TEXT PRIMARY KEY,
  last_sent_at TIMESTAMPTZ NOT NULL
);
