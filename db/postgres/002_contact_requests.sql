ALTER TABLE orders ADD COLUMN IF NOT EXISTS contact_mobile TEXT;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS contact_requested_at TIMESTAMPTZ;

-- Public showcase orders are examples of one completed direction, not multi-option purchases.
UPDATE orders
SET service_tier = 'TASTER',
    updated_at = CURRENT_TIMESTAMP
WHERE is_showcase = 1
  AND service_tier <> 'TASTER';
