ALTER TABLE orders ADD COLUMN IF NOT EXISTS manual_trade_no TEXT;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_diagnostic_status TEXT NOT NULL DEFAULT 'NONE';
ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_diagnostic_message TEXT;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_diagnostic_updated_at TIMESTAMPTZ;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'orders_payment_diagnostic_status_check'
  ) THEN
    ALTER TABLE orders ADD CONSTRAINT orders_payment_diagnostic_status_check
      CHECK (payment_diagnostic_status IN ('NONE','WAITING','CHECKING','RETRYING','RECOVERED','NEEDS_ADMIN'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS orders_payment_diagnostic_idx
  ON orders(payment_diagnostic_status,payment_diagnostic_updated_at);
