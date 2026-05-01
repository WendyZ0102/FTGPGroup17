import path from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";
import pg from "pg";
import { loadServiceEnvironmentV4 } from "../src/envLoader.mjs";
import { createConfigV4 } from "../src/config.mjs";
import { createDatabaseV4 } from "../src/database/database.mjs";

const { Pool } = pg;

function normalizeSqliteRowsV4(database, tableName) {
  return database.prepare(`SELECT * FROM ${tableName}`).all();
}

async function copyObjectRecordsV4(pool, rows) {
  for (const row of rows) {
    await pool.query(`
      INSERT INTO object_records_v4 (
        id, object_type, product_id_raw, product_id_normalized, owner_address,
        object_uri, content_hash, digest_hex, storage_path, file_name,
        mime_type, metadata_json, created_at
      ) VALUES (
        $1, $2, $3, $4, $5,
        $6, $7, $8, $9, $10,
        $11, $12::jsonb, $13::timestamptz
      )
      ON CONFLICT (id)
      DO UPDATE SET
        object_type = EXCLUDED.object_type,
        product_id_raw = EXCLUDED.product_id_raw,
        product_id_normalized = EXCLUDED.product_id_normalized,
        owner_address = EXCLUDED.owner_address,
        object_uri = EXCLUDED.object_uri,
        content_hash = EXCLUDED.content_hash,
        digest_hex = EXCLUDED.digest_hex,
        storage_path = EXCLUDED.storage_path,
        file_name = EXCLUDED.file_name,
        mime_type = EXCLUDED.mime_type,
        metadata_json = EXCLUDED.metadata_json,
        created_at = EXCLUDED.created_at
    `, [
      row.id,
      row.object_type,
      row.product_id_raw,
      row.product_id_normalized,
      row.owner_address,
      row.object_uri,
      row.content_hash,
      row.digest_hex,
      row.storage_path,
      row.file_name,
      row.mime_type,
      row.metadata_json,
      row.created_at
    ]);
  }
}

async function copyTimelineItemsV4(pool, rows) {
  for (const row of rows) {
    await pool.query(`
      INSERT INTO timeline_items_v4 (
        event_key, chain_id, contract_address, product_id, event_type, event_name,
        tx_hash, block_number, log_index, timestamp, payload_json, source, created_at
      ) VALUES (
        $1, $2, $3, $4, $5, $6,
        $7, $8, $9, $10::timestamptz, $11::jsonb, $12, $13::timestamptz
      )
      ON CONFLICT (event_key) DO NOTHING
    `, [
      row.event_key,
      row.chain_id,
      row.contract_address,
      row.product_id,
      row.event_type,
      row.event_name,
      row.tx_hash,
      row.block_number,
      row.log_index,
      row.timestamp,
      row.payload_json,
      row.source,
      row.created_at
    ]);
  }
}

async function copyIndexerStateV4(pool, rows) {
  for (const row of rows) {
    await pool.query(`
      INSERT INTO indexer_state_v4 (cursor_name, cursor_value, updated_at)
      VALUES ($1, $2, $3::timestamptz)
      ON CONFLICT (cursor_name)
      DO UPDATE SET cursor_value = EXCLUDED.cursor_value, updated_at = EXCLUDED.updated_at
    `, [row.cursor_name, row.cursor_value, row.updated_at]);
  }
}

async function copyEvidenceRecordsV4(pool, rows) {
  for (const row of rows) {
    await pool.query(`
      INSERT INTO evidence_records_v4 (
        id, product_id_raw, product_id_normalized, object_record_id,
        evidence_uri, evidence_hash, manifest_json, signature_base64,
        public_key_pem, algorithm, created_at
      ) VALUES (
        $1, $2, $3, $4,
        $5, $6, $7::jsonb, $8,
        $9, $10, $11::timestamptz
      )
      ON CONFLICT (id)
      DO UPDATE SET
        product_id_raw = EXCLUDED.product_id_raw,
        product_id_normalized = EXCLUDED.product_id_normalized,
        object_record_id = EXCLUDED.object_record_id,
        evidence_uri = EXCLUDED.evidence_uri,
        evidence_hash = EXCLUDED.evidence_hash,
        manifest_json = EXCLUDED.manifest_json,
        signature_base64 = EXCLUDED.signature_base64,
        public_key_pem = EXCLUDED.public_key_pem,
        algorithm = EXCLUDED.algorithm,
        created_at = EXCLUDED.created_at
    `, [
      row.id,
      row.product_id_raw,
      row.product_id_normalized,
      row.object_record_id,
      row.evidence_uri,
      row.evidence_hash,
      row.manifest_json,
      row.signature_base64,
      row.public_key_pem,
      row.algorithm,
      row.created_at
    ]);
  }
}

async function copyInvestmentMintsV4(pool, rows) {
  for (const row of rows) {
    await pool.query(`
      INSERT INTO investment_mints_v4 (
        id, chain_id, contract_address, product_id_normalized,
        investor_address, invested_wei, minted_units, total_units_outstanding_after,
        tx_hash, block_number, log_index, created_at
      ) VALUES (
        $1, $2, $3, $4,
        $5, $6, $7, $8,
        $9, $10, $11, $12::timestamptz
      )
      ON CONFLICT (chain_id, contract_address, tx_hash, log_index) DO NOTHING
    `, [
      row.id,
      row.chain_id,
      row.contract_address,
      row.product_id_normalized,
      row.investor_address,
      row.invested_wei,
      row.minted_units,
      row.total_units_outstanding_after,
      row.tx_hash,
      row.block_number,
      row.log_index,
      row.created_at
    ]);
  }
}

async function copyInvestmentRedemptionsV4(pool, rows) {
  for (const row of rows) {
    await pool.query(`
      INSERT INTO investment_redemptions_v4 (
        id, chain_id, contract_address, product_id_normalized,
        investor_address, burned_units, redeemed_wei,
        tx_hash, block_number, log_index, created_at
      ) VALUES (
        $1, $2, $3, $4,
        $5, $6, $7,
        $8, $9, $10, $11::timestamptz
      )
      ON CONFLICT (chain_id, contract_address, tx_hash, log_index) DO NOTHING
    `, [
      row.id,
      row.chain_id,
      row.contract_address,
      row.product_id_normalized,
      row.investor_address,
      row.burned_units,
      row.redeemed_wei,
      row.tx_hash,
      row.block_number,
      row.log_index,
      row.created_at
    ]);
  }
}

async function copyPaymentAllocationsV4(pool, rows) {
  for (const row of rows) {
    await pool.query(`
      INSERT INTO payment_allocations_v4 (
        id, chain_id, contract_address, product_id_normalized,
        participant_address, operator_address, units, custodial, released,
        tx_hash, block_number, log_index, created_at
      ) VALUES (
        $1, $2, $3, $4,
        $5, $6, $7, $8, $9,
        $10, $11, $12, $13::timestamptz
      )
      ON CONFLICT (chain_id, contract_address, tx_hash, log_index) DO NOTHING
    `, [
      row.id,
      row.chain_id,
      row.contract_address,
      row.product_id_normalized,
      row.participant_address,
      row.operator_address,
      row.units,
      row.custodial,
      row.released,
      row.tx_hash,
      row.block_number,
      row.log_index,
      row.created_at
    ]);
  }
}

async function mainV4() {
  const serviceRootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  loadServiceEnvironmentV4({ serviceRootDir });
  if (!process.env.STORAGE_DRIVER) {
    process.env.STORAGE_DRIVER = "local";
  }

  const config = createConfigV4();
  const sqlitePath = process.argv[2]
    ? path.resolve(process.cwd(), process.argv[2])
    : config.databaseFilePath;

  if (config.databaseDriver !== "postgres") {
    throw new Error("Set DATABASE_DRIVER=postgres before running migration.");
  }

  const targetDatabase = createDatabaseV4({
    databaseDriver: "postgres",
    databaseUrl: config.databaseDirectUrl || config.databaseUrl
  });
  await targetDatabase.initializeV4?.();
  await targetDatabase.closeV4();

  const sqliteDb = new DatabaseSync(sqlitePath);
  const pool = new Pool({
    connectionString: config.databaseDirectUrl || config.databaseUrl,
    ssl: (config.databaseDirectUrl || config.databaseUrl).includes("sslmode=require")
      ? { rejectUnauthorized: false }
      : undefined
  });

  const tableRows = {
    objectRecords: normalizeSqliteRowsV4(sqliteDb, "object_records_v4"),
    timelineItems: normalizeSqliteRowsV4(sqliteDb, "timeline_items_v4"),
    indexerState: normalizeSqliteRowsV4(sqliteDb, "indexer_state_v4"),
    evidenceRecords: normalizeSqliteRowsV4(sqliteDb, "evidence_records_v4"),
    investmentMints: normalizeSqliteRowsV4(sqliteDb, "investment_mints_v4"),
    investmentRedemptions: normalizeSqliteRowsV4(sqliteDb, "investment_redemptions_v4"),
    paymentAllocations: normalizeSqliteRowsV4(sqliteDb, "payment_allocations_v4")
  };

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await copyObjectRecordsV4(client, tableRows.objectRecords);
    await copyTimelineItemsV4(client, tableRows.timelineItems);
    await copyIndexerStateV4(client, tableRows.indexerState);
    await copyEvidenceRecordsV4(client, tableRows.evidenceRecords);
    await copyInvestmentMintsV4(client, tableRows.investmentMints);
    await copyInvestmentRedemptionsV4(client, tableRows.investmentRedemptions);
    await copyPaymentAllocationsV4(client, tableRows.paymentAllocations);
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
    sqliteDb.close();
    await pool.end();
  }

  console.log("[migration-v4] SQLite -> Postgres migration completed.");
  console.log(`[migration-v4] object_records_v4: ${tableRows.objectRecords.length}`);
  console.log(`[migration-v4] timeline_items_v4: ${tableRows.timelineItems.length}`);
  console.log(`[migration-v4] indexer_state_v4: ${tableRows.indexerState.length}`);
  console.log(`[migration-v4] evidence_records_v4: ${tableRows.evidenceRecords.length}`);
  console.log(`[migration-v4] investment_mints_v4: ${tableRows.investmentMints.length}`);
  console.log(`[migration-v4] investment_redemptions_v4: ${tableRows.investmentRedemptions.length}`);
  console.log(`[migration-v4] payment_allocations_v4: ${tableRows.paymentAllocations.length}`);
}

mainV4().catch((error) => {
  console.error("[migration-v4] failed:", error);
  process.exit(1);
});
