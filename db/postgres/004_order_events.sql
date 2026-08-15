CREATE TABLE IF NOT EXISTS order_events (
  id BIGSERIAL PRIMARY KEY,
  order_id BIGINT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL,
  label TEXT NOT NULL,
  detail TEXT,
  actor TEXT NOT NULL DEFAULT 'system',
  created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS order_events_order_created_idx ON order_events(order_id,created_at);

CREATE OR REPLACE FUNCTION record_order_transition() RETURNS trigger AS $$
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    INSERT INTO order_events(order_id,event_type,label,detail)
    VALUES(NEW.id,'status','订单状态更新',OLD.status||' → '||NEW.status);
  END IF;
  IF NEW.job_stage IS DISTINCT FROM OLD.job_stage THEN
    INSERT INTO order_events(order_id,event_type,label,detail)
    VALUES(NEW.id,'job_stage','制作步骤更新',OLD.job_stage||' → '||NEW.job_stage);
  END IF;
  IF NEW.payment_diagnostic_status IS DISTINCT FROM OLD.payment_diagnostic_status THEN
    INSERT INTO order_events(order_id,event_type,label,detail)
    VALUES(NEW.id,'payment','付款核验更新',OLD.payment_diagnostic_status||' → '||NEW.payment_diagnostic_status);
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
DROP TRIGGER IF EXISTS orders_transition_event ON orders;
CREATE TRIGGER orders_transition_event AFTER UPDATE ON orders FOR EACH ROW EXECUTE FUNCTION record_order_transition();
