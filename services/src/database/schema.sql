CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  chain_id BIGINT NOT NULL,
  contract_address TEXT NOT NULL,
  product_id_raw TEXT NOT NULL,
  product_id_normalized TEXT NOT NULL,
  product_category TEXT NOT NULL DEFAULT 'battery',
  manufacturer_address TEXT NOT NULL,
  current_status SMALLINT NOT NULL DEFAULT 1,
  current_metadata_uri TEXT,
  current_metadata_hash TEXT,
  verified BOOLEAN NOT NULL DEFAULT FALSE,
  auditor_address TEXT,
  created_tx_hash TEXT,
  created_block_number BIGINT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (chain_id, contract_address, product_id_normalized)
);

CREATE INDEX IF NOT EXISTS idx_products_product_id_normalized
ON products (product_id_normalized);

CREATE INDEX IF NOT EXISTS idx_products_manufacturer
ON products (manufacturer_address);

CREATE TABLE IF NOT EXISTS product_metadata_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_uuid UUID REFERENCES products(id) ON DELETE CASCADE,
  product_id_raw TEXT,
  product_id_normalized TEXT,
  version_no INTEGER NOT NULL,
  metadata_uri TEXT NOT NULL,
  metadata_hash TEXT NOT NULL,
  metadata_json JSONB NOT NULL,
  prepared_by_address TEXT,
  source TEXT NOT NULL DEFAULT 'backend',
  tx_hash TEXT,
  block_number BIGINT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (product_uuid, version_no)
);

CREATE INDEX IF NOT EXISTS idx_metadata_product_uuid
ON product_metadata_versions (product_uuid);

CREATE INDEX IF NOT EXISTS idx_metadata_json
ON product_metadata_versions USING GIN (metadata_json);

CREATE TABLE IF NOT EXISTS object_records (
  id TEXT PRIMARY KEY,
  object_type TEXT NOT NULL,
  product_uuid UUID REFERENCES products(id) ON DELETE SET NULL,
  product_id_raw TEXT,
  product_id_normalized TEXT,
  owner_address TEXT,
  object_uri TEXT NOT NULL UNIQUE,
  bytes32_hash TEXT NOT NULL,
  digest_hex TEXT NOT NULL,
  storage_path TEXT NOT NULL,
  storage_key TEXT,
  file_name TEXT,
  mime_type TEXT,
  file_size_bytes BIGINT,
  metadata_json JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_object_records_product_uuid
ON object_records (product_uuid);

CREATE INDEX IF NOT EXISTS idx_object_records_product_id
ON object_records (product_id_normalized);

CREATE INDEX IF NOT EXISTS idx_object_records_type
ON object_records (object_type);

CREATE TABLE IF NOT EXISTS evidence_records (
  id TEXT PRIMARY KEY,
  product_uuid UUID REFERENCES products(id) ON DELETE SET NULL,
  product_id_raw TEXT,
  product_id_normalized TEXT,
  object_record_id TEXT NOT NULL REFERENCES object_records(id) ON DELETE RESTRICT,
  evidence_uri TEXT NOT NULL,
  evidence_hash TEXT NOT NULL,
  evidence_type TEXT NOT NULL DEFAULT 'audit',
  manifest_json JSONB NOT NULL,
  signature_base64 TEXT NOT NULL,
  public_key_pem TEXT NOT NULL,
  public_key_fingerprint TEXT,
  algorithm TEXT NOT NULL DEFAULT 'ed25519',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_evidence_product_uuid
ON evidence_records (product_uuid);

CREATE INDEX IF NOT EXISTS idx_evidence_product_id
ON evidence_records (product_id_normalized);

CREATE INDEX IF NOT EXISTS idx_evidence_manifest
ON evidence_records USING GIN (manifest_json);

CREATE TABLE IF NOT EXISTS verification_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_uuid UUID REFERENCES products(id) ON DELETE CASCADE,
  product_id_normalized TEXT,
  evidence_record_id TEXT REFERENCES evidence_records(id) ON DELETE SET NULL,
  auditor_address TEXT NOT NULL,
  passed BOOLEAN NOT NULL,
  note TEXT,
  evidence_uri TEXT,
  evidence_hash TEXT NOT NULL,
  tx_hash TEXT,
  block_number BIGINT,
  log_index INTEGER,
  verified_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_verification_product_uuid
ON verification_records (product_uuid);

CREATE TABLE IF NOT EXISTS product_trace_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_uuid UUID REFERENCES products(id) ON DELETE CASCADE,
  product_id_normalized TEXT,
  trace_index BIGINT,
  event_type TEXT NOT NULL,
  operator_address TEXT,
  record_uri TEXT,
  record_hash TEXT NOT NULL,
  prev_trace_hash TEXT,
  new_trace_hash TEXT,
  payload_json JSONB,
  tx_hash TEXT,
  block_number BIGINT,
  log_index INTEGER,
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_trace_product_uuid
ON product_trace_events (product_uuid);

CREATE INDEX IF NOT EXISTS idx_trace_product_id
ON product_trace_events (product_id_normalized);

CREATE INDEX IF NOT EXISTS idx_trace_payload
ON product_trace_events USING GIN (payload_json);

CREATE TABLE IF NOT EXISTS timeline_items (
  event_key TEXT PRIMARY KEY,
  chain_id BIGINT,
  contract_address TEXT,
  product_id TEXT NOT NULL,
  event_type TEXT NOT NULL,
  tx_hash TEXT NOT NULL,
  block_number BIGINT NOT NULL,
  log_index INTEGER NOT NULL,
  timestamp TIMESTAMPTZ NOT NULL,
  payload_json JSONB NOT NULL,
  source TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_timeline_product_id
ON timeline_items (product_id);

CREATE INDEX IF NOT EXISTS idx_timeline_order
ON timeline_items (chain_id, contract_address, block_number, log_index);

CREATE TABLE IF NOT EXISTS onchain_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  chain_id BIGINT NOT NULL,
  contract_address TEXT NOT NULL,
  product_id_normalized TEXT,
  event_name TEXT NOT NULL,
  event_type TEXT NOT NULL,
  tx_hash TEXT NOT NULL,
  block_number BIGINT NOT NULL,
  log_index INTEGER NOT NULL,
  block_timestamp TIMESTAMPTZ,
  payload_json JSONB NOT NULL,
  indexed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (chain_id, contract_address, tx_hash, log_index)
);

CREATE INDEX IF NOT EXISTS idx_onchain_events_product
ON onchain_events (chain_id, contract_address, product_id_normalized);

CREATE INDEX IF NOT EXISTS idx_onchain_events_order
ON onchain_events (chain_id, contract_address, block_number, log_index);

CREATE TABLE IF NOT EXISTS indexer_cursors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  chain_id BIGINT NOT NULL,
  contract_address TEXT NOT NULL,
  cursor_name TEXT NOT NULL DEFAULT 'last_synced_block',
  cursor_value BIGINT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (chain_id, contract_address, cursor_name)
);

CREATE TABLE IF NOT EXISTS investment_terms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  chain_id BIGINT,
  contract_address TEXT,
  product_uuid UUID REFERENCES products(id) ON DELETE CASCADE,
  product_id_normalized TEXT,
  base_price_wei NUMERIC(78,0) NOT NULL,
  slope_wei NUMERIC(78,0) NOT NULL,
  bonding_curve_scale NUMERIC(78,0) NOT NULL DEFAULT 1000000,
  capital_receiver_address TEXT NOT NULL,
  target_raise_wei NUMERIC(78,0),
  max_raise_wei NUMERIC(78,0),
  expected_return_pool_wei NUMERIC(78,0),
  configured_tx_hash TEXT,
  configured_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (chain_id, contract_address, product_id_normalized)
);

CREATE TABLE IF NOT EXISTS investment_mints (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  chain_id BIGINT,
  contract_address TEXT,
  product_uuid UUID REFERENCES products(id) ON DELETE CASCADE,
  product_id_normalized TEXT,
  investor_address TEXT NOT NULL,
  invested_wei NUMERIC(78,0) NOT NULL,
  minted_units NUMERIC(78,0) NOT NULL,
  total_units_outstanding_after NUMERIC(78,0),
  tx_hash TEXT NOT NULL,
  block_number BIGINT,
  log_index INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (chain_id, contract_address, tx_hash, log_index)
);

CREATE INDEX IF NOT EXISTS idx_investment_mints_product
ON investment_mints (product_uuid);

CREATE INDEX IF NOT EXISTS idx_investment_mints_investor
ON investment_mints (investor_address);

CREATE TABLE IF NOT EXISTS capital_withdrawals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  chain_id BIGINT,
  contract_address TEXT,
  product_uuid UUID REFERENCES products(id) ON DELETE CASCADE,
  product_id_normalized TEXT,
  receiver_address TEXT NOT NULL,
  operator_address TEXT NOT NULL,
  amount_wei NUMERIC(78,0) NOT NULL,
  tx_hash TEXT NOT NULL,
  block_number BIGINT,
  log_index INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (chain_id, contract_address, tx_hash, log_index)
);

CREATE TABLE IF NOT EXISTS return_pool_deposits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  chain_id BIGINT,
  contract_address TEXT,
  product_uuid UUID REFERENCES products(id) ON DELETE CASCADE,
  product_id_normalized TEXT,
  payer_address TEXT NOT NULL,
  amount_wei NUMERIC(78,0) NOT NULL,
  return_pool_wei_after NUMERIC(78,0),
  tx_hash TEXT NOT NULL,
  block_number BIGINT,
  log_index INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (chain_id, contract_address, tx_hash, log_index)
);

CREATE TABLE IF NOT EXISTS investment_redemptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  chain_id BIGINT,
  contract_address TEXT,
  product_uuid UUID REFERENCES products(id) ON DELETE CASCADE,
  product_id_normalized TEXT,
  investor_address TEXT NOT NULL,
  burned_units NUMERIC(78,0) NOT NULL,
  redeemed_wei NUMERIC(78,0) NOT NULL,
  tx_hash TEXT NOT NULL,
  block_number BIGINT,
  log_index INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (chain_id, contract_address, tx_hash, log_index)
);

CREATE TABLE IF NOT EXISTS payment_escrows (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  chain_id BIGINT,
  contract_address TEXT,
  product_uuid UUID REFERENCES products(id) ON DELETE CASCADE,
  product_id_normalized TEXT,
  customer_address TEXT NOT NULL,
  custodian_address TEXT,
  payment_reserve_wei NUMERIC(78,0) NOT NULL DEFAULT 0,
  customer_unallocated_units NUMERIC(78,0) NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (chain_id, contract_address, product_id_normalized)
);

CREATE TABLE IF NOT EXISTS payment_allocations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  chain_id BIGINT,
  contract_address TEXT,
  product_uuid UUID REFERENCES products(id) ON DELETE CASCADE,
  product_id_normalized TEXT,
  participant_address TEXT NOT NULL,
  operator_address TEXT NOT NULL,
  units NUMERIC(78,0) NOT NULL,
  custodial BOOLEAN NOT NULL,
  released BOOLEAN NOT NULL DEFAULT FALSE,
  tx_hash TEXT NOT NULL,
  block_number BIGINT,
  log_index INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (chain_id, contract_address, tx_hash, log_index)
);

CREATE INDEX IF NOT EXISTS idx_payment_allocations_product
ON payment_allocations (product_uuid);

CREATE INDEX IF NOT EXISTS idx_payment_allocations_participant
ON payment_allocations (participant_address);

CREATE TABLE IF NOT EXISTS payment_redemptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  chain_id BIGINT,
  contract_address TEXT,
  product_uuid UUID REFERENCES products(id) ON DELETE CASCADE,
  product_id_normalized TEXT,
  redeemer_address TEXT NOT NULL,
  redemption_type TEXT NOT NULL,
  burned_units NUMERIC(78,0) NOT NULL,
  redeemed_wei NUMERIC(78,0) NOT NULL,
  tx_hash TEXT NOT NULL,
  block_number BIGINT,
  log_index INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (chain_id, contract_address, tx_hash, log_index)
);

CREATE INDEX IF NOT EXISTS idx_payment_redemptions_product
ON payment_redemptions (product_uuid);

CREATE INDEX IF NOT EXISTS idx_payment_redemptions_redeemer
ON payment_redemptions (redeemer_address);
