import { AsyncLocalStorage } from "node:async_hooks";
import { DatabaseSync } from "node:sqlite";
import pg from "pg";

const { Pool } = pg;

function buildIndexerCursorKeyV4(cursorName, context = {}) {
  const chainId = Number(context.chainId ?? 0);
  const contractAddress = String(context.contractAddress || "offchain").toLowerCase();
  return `${chainId}:${contractAddress}:${cursorName}`;
}

function normalizeContractContextV4(context = {}) {
  const contractAddresses = Array.isArray(context.contractAddresses)
    ? context.contractAddresses.map((item) => String(item || "").toLowerCase()).filter(Boolean)
    : [];
  return {
    chainId: context.chainId == null ? null : Number(context.chainId),
    contractAddress: context.contractAddress ? String(context.contractAddress).toLowerCase() : null,
    contractAddresses
  };
}

function parseJsonV4(rawValue) {
  if (!rawValue) return null;
  if (typeof rawValue === "object") return rawValue;
  return JSON.parse(rawValue);
}

function toTimelineRecordV4(row) {
  return {
    type: row.event_type,
    txHash: row.tx_hash,
    blockNumber: row.block_number,
    logIndex: row.log_index,
    timestamp: row.timestamp,
    payload: parseJsonV4(row.payload_json) || {},
    source: row.source
  };
}

function toObjectRecordV4(row) {
  if (!row) return null;
  return {
    ...row,
    metadata_json: parseJsonV4(row.metadata_json)
  };
}

function toEvidenceRecordV4(row) {
  if (!row) return null;
  return {
    ...row,
    manifest_json: parseJsonV4(row.manifest_json)
  };
}

function createSqliteDatabaseV4({ databaseFilePath }) {
  const database = new DatabaseSync(databaseFilePath);

  function ensureColumnV4(tableName, columnName, definitionSql) {
    const columns = database.prepare(`PRAGMA table_info(${tableName})`).all();
    const exists = columns.some((column) => column.name === columnName);
    if (!exists) {
      database.exec(`ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${definitionSql};`);
    }
  }

  database.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = NORMAL;

    CREATE TABLE IF NOT EXISTS object_records_v4 (
      id TEXT PRIMARY KEY,
      object_type TEXT NOT NULL,
      product_id_raw TEXT,
      product_id_normalized TEXT,
      owner_address TEXT,
      object_uri TEXT NOT NULL,
      content_hash TEXT NOT NULL,
      digest_hex TEXT NOT NULL,
      storage_path TEXT,
      file_name TEXT,
      mime_type TEXT,
      metadata_json TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS timeline_items_v4 (
      event_key TEXT PRIMARY KEY,
      chain_id INTEGER,
      contract_address TEXT,
      product_id TEXT NOT NULL,
      event_type TEXT NOT NULL,
      event_name TEXT,
      tx_hash TEXT NOT NULL,
      block_number INTEGER NOT NULL,
      log_index INTEGER NOT NULL,
      timestamp TEXT NOT NULL,
      payload_json TEXT NOT NULL,
      source TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS indexer_state_v4 (
      cursor_name TEXT PRIMARY KEY,
      cursor_value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS evidence_records_v4 (
      id TEXT PRIMARY KEY,
      product_id_raw TEXT,
      product_id_normalized TEXT,
      object_record_id TEXT NOT NULL,
      evidence_uri TEXT NOT NULL,
      evidence_hash TEXT NOT NULL,
      manifest_json TEXT NOT NULL,
      signature_base64 TEXT NOT NULL,
      public_key_pem TEXT NOT NULL,
      algorithm TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS investment_mints_v4 (
      id TEXT PRIMARY KEY,
      chain_id INTEGER,
      contract_address TEXT,
      product_id_normalized TEXT,
      investor_address TEXT,
      invested_wei TEXT NOT NULL,
      minted_units TEXT NOT NULL,
      total_units_outstanding_after TEXT,
      tx_hash TEXT NOT NULL,
      block_number INTEGER,
      log_index INTEGER,
      created_at TEXT NOT NULL,
      UNIQUE(chain_id, contract_address, tx_hash, log_index)
    );

    CREATE TABLE IF NOT EXISTS investment_redemptions_v4 (
      id TEXT PRIMARY KEY,
      chain_id INTEGER,
      contract_address TEXT,
      product_id_normalized TEXT,
      investor_address TEXT,
      burned_units TEXT NOT NULL,
      redeemed_wei TEXT NOT NULL,
      tx_hash TEXT NOT NULL,
      block_number INTEGER,
      log_index INTEGER,
      created_at TEXT NOT NULL,
      UNIQUE(chain_id, contract_address, tx_hash, log_index)
    );

    CREATE TABLE IF NOT EXISTS payment_allocations_v4 (
      id TEXT PRIMARY KEY,
      chain_id INTEGER,
      contract_address TEXT,
      product_id_normalized TEXT,
      participant_address TEXT,
      operator_address TEXT,
      units TEXT NOT NULL,
      custodial INTEGER NOT NULL,
      released INTEGER NOT NULL DEFAULT 0,
      tx_hash TEXT NOT NULL,
      block_number INTEGER,
      log_index INTEGER,
      created_at TEXT NOT NULL,
      UNIQUE(chain_id, contract_address, tx_hash, log_index)
    );
  `);

  ensureColumnV4("timeline_items_v4", "chain_id", "INTEGER");
  ensureColumnV4("timeline_items_v4", "contract_address", "TEXT");
  ensureColumnV4("timeline_items_v4", "event_name", "TEXT");

  const insertObjectStatement = database.prepare(`
    INSERT OR REPLACE INTO object_records_v4 (
      id, object_type, product_id_raw, product_id_normalized, owner_address,
      object_uri, content_hash, digest_hex, storage_path, file_name,
      mime_type, metadata_json, created_at
    ) VALUES (
      @id, @objectType, @productIdRaw, @productIdNormalized, @ownerAddress,
      @objectUri, @contentHash, @digestHex, @storagePath, @fileName,
      @mimeType, @metadataJson, @createdAt
    )
  `);

  const getObjectStatement = database.prepare(`
    SELECT * FROM object_records_v4 WHERE id = ?
  `);

  const insertTimelineStatement = database.prepare(`
    INSERT OR IGNORE INTO timeline_items_v4 (
      event_key, chain_id, contract_address, product_id, event_type, event_name, tx_hash, block_number,
      log_index, timestamp, payload_json, source, created_at
    ) VALUES (
      @eventKey, @chainId, @contractAddress, @productId, @eventType, @eventName, @txHash, @blockNumber,
      @logIndex, @timestamp, @payloadJson, @source, @createdAt
    )
  `);

  const upsertIndexerStateStatement = database.prepare(`
    INSERT INTO indexer_state_v4 (cursor_name, cursor_value, updated_at)
    VALUES (@cursorName, @cursorValue, @updatedAt)
    ON CONFLICT(cursor_name)
    DO UPDATE SET cursor_value = excluded.cursor_value, updated_at = excluded.updated_at
  `);

  const getIndexerStateStatement = database.prepare(`
    SELECT cursor_value FROM indexer_state_v4 WHERE cursor_name = ?
  `);

  const insertEvidenceStatement = database.prepare(`
    INSERT OR REPLACE INTO evidence_records_v4 (
      id, product_id_raw, product_id_normalized, object_record_id,
      evidence_uri, evidence_hash, manifest_json, signature_base64,
      public_key_pem, algorithm, created_at
    ) VALUES (
      @id, @productIdRaw, @productIdNormalized, @objectRecordId,
      @evidenceUri, @evidenceHash, @manifestJson, @signatureBase64,
      @publicKeyPem, @algorithm, @createdAt
    )
  `);

  const getEvidenceStatement = database.prepare(`
    SELECT * FROM evidence_records_v4 WHERE id = ?
  `);

  const getSummaryStatement = database.prepare(`
    SELECT
      (SELECT COUNT(*) FROM object_records_v4) AS objectCount,
      (SELECT COUNT(*) FROM timeline_items_v4) AS timelineCount,
      (SELECT COUNT(*) FROM evidence_records_v4) AS evidenceCount,
      (SELECT COUNT(*) FROM investment_mints_v4) AS investmentMintCount,
      (SELECT COUNT(*) FROM investment_redemptions_v4) AS investmentRedemptionCount,
      (SELECT COUNT(*) FROM payment_allocations_v4) AS paymentAllocationCount
  `);

  const insertInvestmentMintStatement = database.prepare(`
    INSERT OR IGNORE INTO investment_mints_v4 (
      id, chain_id, contract_address, product_id_normalized,
      investor_address, invested_wei, minted_units, total_units_outstanding_after,
      tx_hash, block_number, log_index, created_at
    ) VALUES (
      @id, @chainId, @contractAddress, @productIdNormalized,
      @investorAddress, @investedWei, @mintedUnits, @totalUnitsOutstandingAfter,
      @txHash, @blockNumber, @logIndex, @createdAt
    )
  `);

  const insertInvestmentRedemptionStatement = database.prepare(`
    INSERT OR IGNORE INTO investment_redemptions_v4 (
      id, chain_id, contract_address, product_id_normalized,
      investor_address, burned_units, redeemed_wei,
      tx_hash, block_number, log_index, created_at
    ) VALUES (
      @id, @chainId, @contractAddress, @productIdNormalized,
      @investorAddress, @burnedUnits, @redeemedWei,
      @txHash, @blockNumber, @logIndex, @createdAt
    )
  `);

  const insertPaymentAllocationStatement = database.prepare(`
    INSERT OR IGNORE INTO payment_allocations_v4 (
      id, chain_id, contract_address, product_id_normalized,
      participant_address, operator_address, units, custodial, released,
      tx_hash, block_number, log_index, created_at
    ) VALUES (
      @id, @chainId, @contractAddress, @productIdNormalized,
      @participantAddress, @operatorAddress, @units, @custodial, @released,
      @txHash, @blockNumber, @logIndex, @createdAt
    )
  `);

  return {
    async withTransactionV4(callback) {
      database.exec("BEGIN IMMEDIATE TRANSACTION;");
      try {
        const result = await callback();
        database.exec("COMMIT;");
        return result;
      } catch (error) {
        try {
          database.exec("ROLLBACK;");
        } catch {
          // Keep the original error.
        }
        throw error;
      }
    },

    async closeV4() {
      database.close();
    },

    async insertObjectRecordV4(record) {
      insertObjectStatement.run({
        id: record.id,
        objectType: record.objectType,
        productIdRaw: record.productIdRaw ?? null,
        productIdNormalized: record.productIdNormalized ?? null,
        ownerAddress: record.ownerAddress ?? null,
        objectUri: record.objectUri,
        contentHash: record.contentHash,
        digestHex: record.digestHex,
        storagePath: record.storagePath ?? null,
        fileName: record.fileName ?? null,
        mimeType: record.mimeType ?? null,
        metadataJson: record.metadataJson ? JSON.stringify(record.metadataJson) : null,
        createdAt: record.createdAt
      });
      return this.getObjectRecordByIdV4(record.id);
    },

    async getObjectRecordByIdV4(recordId) {
      return toObjectRecordV4(getObjectStatement.get(recordId));
    },

    async insertTimelineItemV4(item, context = {}) {
      const { chainId, contractAddress } = normalizeContractContextV4(context);
      insertTimelineStatement.run({
        eventKey: item.eventKey,
        chainId,
        contractAddress,
        productId: item.productId,
        eventType: item.eventType,
        eventName: item.eventName || item.eventType,
        txHash: item.txHash,
        blockNumber: item.blockNumber,
        logIndex: item.logIndex,
        timestamp: item.timestamp,
        payloadJson: JSON.stringify(item.payload),
        source: item.source,
        createdAt: item.createdAt
      });
    },

    async getTimelineByProductIdV4(productId, context = {}) {
      const { chainId, contractAddress, contractAddresses } = normalizeContractContextV4(context);
      const filters = ["product_id = ?"];
      const params = [productId];

      if (chainId != null) {
        filters.push("chain_id = ?");
        params.push(chainId);
      }

      if (contractAddress) {
        filters.push("contract_address = ?");
        params.push(contractAddress);
      } else if (contractAddresses.length > 0) {
        const placeholders = contractAddresses.map(() => "?").join(",");
        filters.push(`contract_address IN (${placeholders})`);
        params.push(...contractAddresses);
      }

      const statement = database.prepare(`
        SELECT *
        FROM timeline_items_v4
        WHERE ${filters.join(" AND ")}
        ORDER BY block_number ASC, log_index ASC
      `);

      return statement.all(...params).map(toTimelineRecordV4);
    },

    async getIndexerStateV4(cursorName = "last_synced_block", context = {}) {
      const row = getIndexerStateStatement.get(buildIndexerCursorKeyV4(cursorName, context));
      return row ? row.cursor_value : null;
    },

    async setIndexerStateV4(cursorName, cursorValue, context = {}) {
      upsertIndexerStateStatement.run({
        cursorName: buildIndexerCursorKeyV4(cursorName, context),
        cursorValue: String(cursorValue),
        updatedAt: new Date().toISOString()
      });
    },

    async insertEvidenceRecordV4(record) {
      insertEvidenceStatement.run({
        id: record.id,
        productIdRaw: record.productIdRaw ?? null,
        productIdNormalized: record.productIdNormalized ?? null,
        objectRecordId: record.objectRecordId,
        evidenceUri: record.evidenceUri,
        evidenceHash: record.evidenceHash,
        manifestJson: JSON.stringify(record.manifest),
        signatureBase64: record.signatureBase64,
        publicKeyPem: record.publicKeyPem,
        algorithm: record.algorithm,
        createdAt: record.createdAt
      });
      return this.getEvidenceRecordByIdV4(record.id);
    },

    async getEvidenceRecordByIdV4(recordId) {
      return toEvidenceRecordV4(getEvidenceStatement.get(recordId));
    },

    async getServiceSummaryV4() {
      const row = getSummaryStatement.get();
      const cursorRows = database.prepare(`
        SELECT cursor_name, cursor_value FROM indexer_state_v4 WHERE cursor_name LIKE ?
      `).all(`%:last_synced_block`);
      const cursorValues = cursorRows
        .map((item) => Number(item.cursor_value))
        .filter((value) => Number.isFinite(value));
      const latestCursorValue = cursorValues.length > 0 ? Math.max(...cursorValues) : null;
      return {
        objectCount: Number(row.objectCount || 0),
        timelineCount: Number(row.timelineCount || 0),
        evidenceCount: Number(row.evidenceCount || 0),
        investmentMintCount: Number(row.investmentMintCount || 0),
        investmentRedemptionCount: Number(row.investmentRedemptionCount || 0),
        paymentAllocationCount: Number(row.paymentAllocationCount || 0),
        lastSyncedBlock: latestCursorValue
      };
    },

    async insertFinanceLedgerEventV5(event, context = {}) {
      const payload = event.payload || {};
      const { chainId, contractAddress } = normalizeContractContextV4(context);
      const baseRow = {
        chainId,
        contractAddress,
        productIdNormalized: event.productId || payload.productId || payload.product_id || null,
        txHash: event.txHash || "",
        blockNumber: event.blockNumber ?? null,
        logIndex: event.logIndex ?? null,
        createdAt: event.timestamp || new Date().toISOString()
      };

      if (event.eventName === "ProductInvestmentMintedV5") {
        insertInvestmentMintStatement.run({
          id: `${baseRow.txHash}:${baseRow.logIndex}:mint`,
          ...baseRow,
          investorAddress: payload.investor || null,
          investedWei: String(payload.investedWei ?? "0"),
          mintedUnits: String(payload.mintedUnits ?? "0"),
          totalUnitsOutstandingAfter: payload.totalUnitsOutstanding == null ? null : String(payload.totalUnitsOutstanding)
        });
        return;
      }

      if (event.eventName === "InvestmentUnitsRedeemedV5") {
        insertInvestmentRedemptionStatement.run({
          id: `${baseRow.txHash}:${baseRow.logIndex}:redeem`,
          ...baseRow,
          investorAddress: payload.investor || null,
          burnedUnits: String(payload.burnedUnits ?? "0"),
          redeemedWei: String(payload.redeemedWei ?? "0")
        });
        return;
      }

      if (event.eventName === "PaymentUnitsAllocatedV5" || event.eventName === "CustodiedPaymentReleasedV5") {
        const custodial = event.eventName === "CustodiedPaymentReleasedV5" ? 1 : (payload.custodial ? 1 : 0);
        const released = event.eventName === "CustodiedPaymentReleasedV5" ? 1 : (payload.custodial ? 0 : 1);
        insertPaymentAllocationStatement.run({
          id: `${baseRow.txHash}:${baseRow.logIndex}:allocation`,
          ...baseRow,
          participantAddress: payload.participant || null,
          operatorAddress: payload.operator || payload.custodian || null,
          units: String(payload.units ?? "0"),
          custodial,
          released
        });
      }
    }
  };
}

async function initializePostgresSchemaV4(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS object_records_v4 (
      id TEXT PRIMARY KEY,
      object_type TEXT NOT NULL,
      product_id_raw TEXT,
      product_id_normalized TEXT,
      owner_address TEXT,
      object_uri TEXT NOT NULL,
      content_hash TEXT NOT NULL,
      digest_hex TEXT NOT NULL,
      storage_path TEXT,
      file_name TEXT,
      mime_type TEXT,
      metadata_json JSONB,
      created_at TIMESTAMPTZ NOT NULL
    );

    CREATE TABLE IF NOT EXISTS timeline_items_v4 (
      event_key TEXT PRIMARY KEY,
      chain_id BIGINT,
      contract_address TEXT,
      product_id TEXT NOT NULL,
      event_type TEXT NOT NULL,
      event_name TEXT,
      tx_hash TEXT NOT NULL,
      block_number BIGINT NOT NULL,
      log_index INTEGER NOT NULL,
      timestamp TIMESTAMPTZ NOT NULL,
      payload_json JSONB NOT NULL,
      source TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL
    );

    CREATE TABLE IF NOT EXISTS indexer_state_v4 (
      cursor_name TEXT PRIMARY KEY,
      cursor_value TEXT NOT NULL,
      updated_at TIMESTAMPTZ NOT NULL
    );

    CREATE TABLE IF NOT EXISTS evidence_records_v4 (
      id TEXT PRIMARY KEY,
      product_id_raw TEXT,
      product_id_normalized TEXT,
      object_record_id TEXT NOT NULL,
      evidence_uri TEXT NOT NULL,
      evidence_hash TEXT NOT NULL,
      manifest_json JSONB NOT NULL,
      signature_base64 TEXT NOT NULL,
      public_key_pem TEXT NOT NULL,
      algorithm TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL
    );

    CREATE TABLE IF NOT EXISTS investment_mints_v4 (
      id TEXT PRIMARY KEY,
      chain_id BIGINT,
      contract_address TEXT,
      product_id_normalized TEXT,
      investor_address TEXT,
      invested_wei TEXT NOT NULL,
      minted_units TEXT NOT NULL,
      total_units_outstanding_after TEXT,
      tx_hash TEXT NOT NULL,
      block_number BIGINT,
      log_index INTEGER,
      created_at TIMESTAMPTZ NOT NULL,
      UNIQUE(chain_id, contract_address, tx_hash, log_index)
    );

    CREATE TABLE IF NOT EXISTS investment_redemptions_v4 (
      id TEXT PRIMARY KEY,
      chain_id BIGINT,
      contract_address TEXT,
      product_id_normalized TEXT,
      investor_address TEXT,
      burned_units TEXT NOT NULL,
      redeemed_wei TEXT NOT NULL,
      tx_hash TEXT NOT NULL,
      block_number BIGINT,
      log_index INTEGER,
      created_at TIMESTAMPTZ NOT NULL,
      UNIQUE(chain_id, contract_address, tx_hash, log_index)
    );

    CREATE TABLE IF NOT EXISTS payment_allocations_v4 (
      id TEXT PRIMARY KEY,
      chain_id BIGINT,
      contract_address TEXT,
      product_id_normalized TEXT,
      participant_address TEXT,
      operator_address TEXT,
      units TEXT NOT NULL,
      custodial SMALLINT NOT NULL,
      released SMALLINT NOT NULL DEFAULT 0,
      tx_hash TEXT NOT NULL,
      block_number BIGINT,
      log_index INTEGER,
      created_at TIMESTAMPTZ NOT NULL,
      UNIQUE(chain_id, contract_address, tx_hash, log_index)
    );
  `);

  await pool.query("ALTER TABLE timeline_items_v4 ADD COLUMN IF NOT EXISTS chain_id BIGINT");
  await pool.query("ALTER TABLE timeline_items_v4 ADD COLUMN IF NOT EXISTS contract_address TEXT");
  await pool.query("ALTER TABLE timeline_items_v4 ADD COLUMN IF NOT EXISTS event_name TEXT");

  await pool.query("CREATE INDEX IF NOT EXISTS idx_object_records_product_id_v4 ON object_records_v4(product_id_normalized)");
  await pool.query("CREATE INDEX IF NOT EXISTS idx_timeline_product_id_v4 ON timeline_items_v4(product_id)");
  await pool.query("CREATE INDEX IF NOT EXISTS idx_timeline_chain_contract_v4 ON timeline_items_v4(chain_id, contract_address)");
}

function createPostgresDatabaseV4({ databaseUrl, maxConnections = 5 }) {
  const pool = new Pool({
    connectionString: databaseUrl,
    max: maxConnections,
    ssl: databaseUrl.includes("sslmode=require")
      ? { rejectUnauthorized: false }
      : undefined
  });

  const txStore = new AsyncLocalStorage();

  function currentQueryTargetV4() {
    return txStore.getStore() || pool;
  }

  async function queryV4(text, values = []) {
    const target = currentQueryTargetV4();
    return target.query(text, values);
  }

  async function initializeV4() {
    await initializePostgresSchemaV4(pool);
  }

  return {
    async initializeV4() {
      await initializeV4();
    },

    async withTransactionV4(callback) {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const result = await txStore.run(client, async () => callback());
        await client.query("COMMIT");
        return result;
      } catch (error) {
        try {
          await client.query("ROLLBACK");
        } catch {
          // Keep the original error.
        }
        throw error;
      } finally {
        client.release();
      }
    },

    async closeV4() {
      await pool.end();
    },

    async insertObjectRecordV4(record) {
      await queryV4(`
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
        record.id,
        record.objectType,
        record.productIdRaw ?? null,
        record.productIdNormalized ?? null,
        record.ownerAddress ?? null,
        record.objectUri,
        record.contentHash,
        record.digestHex,
        record.storagePath ?? null,
        record.fileName ?? null,
        record.mimeType ?? null,
        record.metadataJson ? JSON.stringify(record.metadataJson) : null,
        record.createdAt
      ]);

      return this.getObjectRecordByIdV4(record.id);
    },

    async getObjectRecordByIdV4(recordId) {
      const result = await queryV4("SELECT * FROM object_records_v4 WHERE id = $1", [recordId]);
      return toObjectRecordV4(result.rows[0] || null);
    },

    async insertTimelineItemV4(item, context = {}) {
      const { chainId, contractAddress } = normalizeContractContextV4(context);
      await queryV4(`
        INSERT INTO timeline_items_v4 (
          event_key, chain_id, contract_address, product_id, event_type, event_name, tx_hash, block_number,
          log_index, timestamp, payload_json, source, created_at
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7, $8,
          $9, $10::timestamptz, $11::jsonb, $12, $13::timestamptz
        )
        ON CONFLICT (event_key) DO NOTHING
      `, [
        item.eventKey,
        chainId,
        contractAddress,
        item.productId,
        item.eventType,
        item.eventName || item.eventType,
        item.txHash,
        item.blockNumber,
        item.logIndex,
        item.timestamp,
        JSON.stringify(item.payload || {}),
        item.source,
        item.createdAt
      ]);
    },

    async getTimelineByProductIdV4(productId, context = {}) {
      const { chainId, contractAddress, contractAddresses } = normalizeContractContextV4(context);
      const filters = ["product_id = $1"];
      const values = [productId];
      let parameterIndex = values.length;

      if (chainId != null) {
        parameterIndex += 1;
        filters.push(`chain_id = $${parameterIndex}`);
        values.push(chainId);
      }

      if (contractAddress) {
        parameterIndex += 1;
        filters.push(`contract_address = $${parameterIndex}`);
        values.push(contractAddress);
      } else if (contractAddresses.length > 0) {
        const placeholders = contractAddresses.map((_, idx) => `$${parameterIndex + idx + 1}`).join(",");
        filters.push(`contract_address IN (${placeholders})`);
        values.push(...contractAddresses);
        parameterIndex += contractAddresses.length;
      }

      const result = await queryV4(`
        SELECT *
        FROM timeline_items_v4
        WHERE ${filters.join(" AND ")}
        ORDER BY block_number ASC, log_index ASC
      `, values);

      return result.rows.map(toTimelineRecordV4);
    },

    async getIndexerStateV4(cursorName = "last_synced_block", context = {}) {
      const result = await queryV4(
        "SELECT cursor_value FROM indexer_state_v4 WHERE cursor_name = $1",
        [buildIndexerCursorKeyV4(cursorName, context)]
      );
      return result.rows[0]?.cursor_value || null;
    },

    async setIndexerStateV4(cursorName, cursorValue, context = {}) {
      await queryV4(`
        INSERT INTO indexer_state_v4 (cursor_name, cursor_value, updated_at)
        VALUES ($1, $2, $3::timestamptz)
        ON CONFLICT (cursor_name)
        DO UPDATE SET cursor_value = EXCLUDED.cursor_value, updated_at = EXCLUDED.updated_at
      `, [
        buildIndexerCursorKeyV4(cursorName, context),
        String(cursorValue),
        new Date().toISOString()
      ]);
    },

    async insertEvidenceRecordV4(record) {
      await queryV4(`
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
        record.id,
        record.productIdRaw ?? null,
        record.productIdNormalized ?? null,
        record.objectRecordId,
        record.evidenceUri,
        record.evidenceHash,
        JSON.stringify(record.manifest),
        record.signatureBase64,
        record.publicKeyPem,
        record.algorithm,
        record.createdAt
      ]);

      return this.getEvidenceRecordByIdV4(record.id);
    },

    async getEvidenceRecordByIdV4(recordId) {
      const result = await queryV4("SELECT * FROM evidence_records_v4 WHERE id = $1", [recordId]);
      return toEvidenceRecordV4(result.rows[0] || null);
    },

    async getServiceSummaryV4() {
      const summaryResult = await queryV4(`
        SELECT
          (SELECT COUNT(*)::bigint FROM object_records_v4) AS object_count,
          (SELECT COUNT(*)::bigint FROM timeline_items_v4) AS timeline_count,
          (SELECT COUNT(*)::bigint FROM evidence_records_v4) AS evidence_count,
          (SELECT COUNT(*)::bigint FROM investment_mints_v4) AS investment_mint_count,
          (SELECT COUNT(*)::bigint FROM investment_redemptions_v4) AS investment_redemption_count,
          (SELECT COUNT(*)::bigint FROM payment_allocations_v4) AS payment_allocation_count
      `);
      const cursorResult = await queryV4(
        "SELECT cursor_value FROM indexer_state_v4 WHERE cursor_name LIKE $1",
        ["%:last_synced_block"]
      );

      const cursorValues = cursorResult.rows
        .map((item) => Number(item.cursor_value))
        .filter((value) => Number.isFinite(value));
      const latestCursorValue = cursorValues.length > 0 ? Math.max(...cursorValues) : null;
      const row = summaryResult.rows[0] || {};

      return {
        objectCount: Number(row.object_count || 0),
        timelineCount: Number(row.timeline_count || 0),
        evidenceCount: Number(row.evidence_count || 0),
        investmentMintCount: Number(row.investment_mint_count || 0),
        investmentRedemptionCount: Number(row.investment_redemption_count || 0),
        paymentAllocationCount: Number(row.payment_allocation_count || 0),
        lastSyncedBlock: latestCursorValue
      };
    },

    async insertFinanceLedgerEventV5(event, context = {}) {
      const payload = event.payload || {};
      const { chainId, contractAddress } = normalizeContractContextV4(context);
      const baseRow = {
        chainId,
        contractAddress,
        productIdNormalized: event.productId || payload.productId || payload.product_id || null,
        txHash: event.txHash || "",
        blockNumber: event.blockNumber ?? null,
        logIndex: event.logIndex ?? null,
        createdAt: event.timestamp || new Date().toISOString()
      };

      if (event.eventName === "ProductInvestmentMintedV5") {
        await queryV4(`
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
          `${baseRow.txHash}:${baseRow.logIndex}:mint`,
          baseRow.chainId,
          baseRow.contractAddress,
          baseRow.productIdNormalized,
          payload.investor || null,
          String(payload.investedWei ?? "0"),
          String(payload.mintedUnits ?? "0"),
          payload.totalUnitsOutstanding == null ? null : String(payload.totalUnitsOutstanding),
          baseRow.txHash,
          baseRow.blockNumber,
          baseRow.logIndex,
          baseRow.createdAt
        ]);
        return;
      }

      if (event.eventName === "InvestmentUnitsRedeemedV5") {
        await queryV4(`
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
          `${baseRow.txHash}:${baseRow.logIndex}:redeem`,
          baseRow.chainId,
          baseRow.contractAddress,
          baseRow.productIdNormalized,
          payload.investor || null,
          String(payload.burnedUnits ?? "0"),
          String(payload.redeemedWei ?? "0"),
          baseRow.txHash,
          baseRow.blockNumber,
          baseRow.logIndex,
          baseRow.createdAt
        ]);
        return;
      }

      if (event.eventName === "PaymentUnitsAllocatedV5" || event.eventName === "CustodiedPaymentReleasedV5") {
        const custodial = event.eventName === "CustodiedPaymentReleasedV5" ? 1 : (payload.custodial ? 1 : 0);
        const released = event.eventName === "CustodiedPaymentReleasedV5" ? 1 : (payload.custodial ? 0 : 1);
        await queryV4(`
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
          `${baseRow.txHash}:${baseRow.logIndex}:allocation`,
          baseRow.chainId,
          baseRow.contractAddress,
          baseRow.productIdNormalized,
          payload.participant || null,
          payload.operator || payload.custodian || null,
          String(payload.units ?? "0"),
          custodial,
          released,
          baseRow.txHash,
          baseRow.blockNumber,
          baseRow.logIndex,
          baseRow.createdAt
        ]);
      }
    }
  };
}

export function createDatabaseV4({
  databaseDriver,
  databaseFilePath,
  databaseUrl,
  maxConnections
}) {
  if (databaseDriver === "postgres") {
    return createPostgresDatabaseV4({
      databaseUrl,
      maxConnections
    });
  }

  if (databaseDriver === "sqlite") {
    return createSqliteDatabaseV4({ databaseFilePath });
  }

  throw new Error(`Unsupported database driver: ${databaseDriver}`);
}
