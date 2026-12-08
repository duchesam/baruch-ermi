-- Additive outbound/inbound audit log. CRM property and probate records remain
-- in crm_workspace JSON, so entity_id is a stable application record ID and
-- intentionally has no relational foreign key.
CREATE TABLE IF NOT EXISTS outreach_logs (
  id TEXT PRIMARY KEY,
  entity_type TEXT NOT NULL CHECK (entity_type IN ('property','probate_case','inquiry')),
  entity_id TEXT NOT NULL,
  channel TEXT NOT NULL CHECK (channel IN ('EMAIL','SMS','CALL')),
  direction TEXT NOT NULL CHECK (direction IN ('OUTBOUND','INBOUND')),
  step_number INTEGER NOT NULL DEFAULT 0,
  subject TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL,
  provider_message_id TEXT NOT NULL DEFAULT '',
  idempotency_key TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'queued',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS outreach_logs_entity_created_idx
  ON outreach_logs(entity_type, entity_id, created_at);
