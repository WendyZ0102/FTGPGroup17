import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pg from "pg";

const { Pool } = pg;

const __filenameV4 = fileURLToPath(import.meta.url);
const __dirnameV4 = path.dirname(__filenameV4);
const DEFAULT_SCHEMA_FILE_PATH_V4 = path.resolve(__dirnameV4, "schema.sql");

const DEFAULT_CURSOR_CONTEXT_V4 = {
  chainId: 0,
  contractAddress: "offchain"
};

function normalizeCursorContextV4(context = {}) {
  return {
    chainId: Number(context.chainId ?? DEFAULT_CURSOR_CONTEXT_V4.chainId),
    contractAddress: String(context.contractAddress || DEFAULT_CURSOR_CONTEXT_V4.contractAddress).toLowerCase()
  };
}

function normalizeContractContextV4(context = {}) {
  return {
    chainId: context.chainId == null ? null : Number(context.chainId),
    contractAddress: context.contractAddress ? String(context.contractAddress).toLowerCase() : null
  };
}

function toIsoStringV4(value) {
  if (!value) return null;
  return value instanceof Date ? value.toISOString() : String(value);
}

function getPublicKeyFingerprintV4(publicKeyPem) {
  if (!publicKeyPem) return null;
  return crypto.createHash("sha256").update(publicKeyPem).digest("hex");
}

function mapObjectRecordRowV4(row) {
  if (!row) return null;
  return {
    id: row.id,
    object_type: row.object_type,
    product_id_raw: row.product_id_raw,
    product_id_normalized: row.product_id_normalized,
    owner_address: row.owner_address,
    object_uri: row.object_uri,
    content_hash: row.bytes32_hash,
    digest_hex: row.digest_hex,
    storage_path: row.storage_path,
    file_name: row.file_name,
    mime_type: row.mime_type,
    metadata_json: row.metadata_json ?? null,
    created_at: toIsoStringV4(row.created_at)
  };
}

function mapEvidenceRecordRowV4(row) {
  if (!row) return null;
  return {
    id: row.id,
    product_id_raw: row.product_id_raw,
    product_id_normalized: row.product_id_normalized,
    object_record_id: row.object_record_id,
    evidence_uri: row.evidence_uri,
    evidence_hash: row.evidence_hash,
    manifest_json: row.manifest_json ?? null,
    signature_base64: row.signature_base64,
    public_key_pem: row.public_key_pem,
    algorithm: row.algorithm,
    created_at: toIsoStringV4(row.created_at)
  };
}

function getProductIdFromPayloadV4(event) {
  return event.productId || event.product_id || null;
}

function getFinanceEventBaseParamsV5(event) {
  return {
    productId: getProductIdFromPayloadV4(event.payload) || event.productId,
    txHash: event.txHash,
    blockNumber: event.blockNumber,
    logIndex: event.logIndex,
    timestamp: event.timestamp
  };
}

export async function createPostgresDatabaseV4({
  connectionString,
  schemaFilePath = DEFAULT_SCHEMA_FILE_PATH_V4,
  ssl = false
}) {
  const pool = new Pool({
    connectionString,
    ssl: ssl ? { rejectUnauthorized: false } : false
  });

  const schemaSql = fs.readFileSync(schemaFilePath, "utf8");
  await pool.query(schemaSql);

  return {
    async closeV4() {
      await pool.end();
    },

    async insertObjectRecordV4(record) {
      await pool.query(
        `
          INSERT INTO object_records (
            id, object_type, product_id_raw, product_id_normalized, owner_address,
            object_uri, bytes32_hash, digest_hex, storage_path, storage_key,
            file_name, mime_type, metadata_json, created_at
          ) VALUES (
            $1, $2, $3, $4, $5,
            $6, $7, $8, $9, $10,
            $11, $12, $13::jsonb, $14
          )
          ON CONFLICT (id)
          DO UPDATE SET
            object_type = excluded.object_type,
            product_id_raw = excluded.product_id_raw,
            product_id_normalized = excluded.product_id_normalized,
            owner_address = excluded.owner_address,
            object_uri = excluded.object_uri,
            bytes32_hash = excluded.bytes32_hash,
            digest_hex = excluded.digest_hex,
            storage_path = excluded.storage_path,
            storage_key = excluded.storage_key,
            file_name = excluded.file_name,
            mime_type = excluded.mime_type,
            metadata_json = excluded.metadata_json,
            created_at = excluded.created_at
        `,
        [
          record.id,
          record.objectType,
          record.productIdRaw ?? null,
          record.productIdNormalized ?? null,
          record.ownerAddress ?? null,
          record.objectUri,
          record.contentHash,
          record.digestHex,
          record.storagePath,
          record.storagePath,
          record.fileName ?? null,
          record.mimeType ?? null,
          record.metadataJson ? JSON.stringify(record.metadataJson) : null,
          record.createdAt
        ]
      );
      return this.getObjectRecordByIdV4(record.id);
    },

    async getObjectRecordByIdV4(recordId) {
      const result = await pool.query(
        `
          SELECT *
          FROM object_records
          WHERE id = $1
        `,
        [recordId]
      );
      return mapObjectRecordRowV4(result.rows[0]);
    },

    async insertTimelineItemV4(item, context = {}) {
      const { chainId, contractAddress } = normalizeContractContextV4(context);
      await pool.query(
        `
          INSERT INTO timeline_items (
            event_key, chain_id, contract_address, product_id, event_type,
            tx_hash, block_number, log_index, timestamp, payload_json,
            source, created_at
          ) VALUES (
            $1, $2, $3, $4, $5,
            $6, $7, $8, $9, $10::jsonb,
            $11, $12
          )
          ON CONFLICT (event_key) DO NOTHING
        `,
        [
          item.eventKey,
          chainId,
          contractAddress,
          item.productId,
          item.eventType,
          item.txHash,
          item.blockNumber,
          item.logIndex,
          item.timestamp,
          JSON.stringify(item.payload || {}),
          item.source,
          item.createdAt
        ]
      );

      if (chainId != null && contractAddress) {
        await pool.query(
          `
            INSERT INTO onchain_events (
              chain_id, contract_address, product_id_normalized, event_name,
              event_type, tx_hash, block_number, log_index, block_timestamp,
              payload_json, indexed_at
            ) VALUES (
              $1, $2, $3, $4,
              $5, $6, $7, $8, $9,
              $10::jsonb, $11
            )
            ON CONFLICT (chain_id, contract_address, tx_hash, log_index) DO NOTHING
          `,
          [
            chainId,
            contractAddress,
            item.productId,
            item.eventName || item.eventType,
            item.eventType,
            item.txHash,
            item.blockNumber,
            item.logIndex,
            item.timestamp,
            JSON.stringify(item.payload || {}),
            item.createdAt
          ]
        );
      }
    },

    async getTimelineByProductIdV4(productId, context = {}) {
      const { chainId, contractAddress } = normalizeContractContextV4(context);
      const params = [productId];
      const filters = ["product_id = $1"];

      if (chainId != null) {
        params.push(chainId);
        filters.push(`chain_id = $${params.length}`);
      }
      if (contractAddress) {
        params.push(contractAddress);
        filters.push(`contract_address = $${params.length}`);
      }

      const result = await pool.query(
        `
          SELECT *
          FROM timeline_items
          WHERE ${filters.join(" AND ")}
          ORDER BY block_number ASC, log_index ASC
        `,
        params
      );

      return result.rows.map((row) => ({
        type: row.event_type,
        txHash: row.tx_hash,
        blockNumber: Number(row.block_number),
        logIndex: Number(row.log_index),
        timestamp: toIsoStringV4(row.timestamp),
        payload: row.payload_json || {},
        source: row.source
      }));
    },

    async getIndexerStateV4(cursorName = "last_synced_block", context = {}) {
      const { chainId, contractAddress } = normalizeCursorContextV4(context);
      const result = await pool.query(
        `
          SELECT cursor_value
          FROM indexer_cursors
          WHERE chain_id = $1
            AND contract_address = $2
            AND cursor_name = $3
        `,
        [chainId, contractAddress, cursorName]
      );
      return result.rows[0] ? String(result.rows[0].cursor_value) : null;
    },

    async setIndexerStateV4(cursorName, cursorValue, context = {}) {
      const { chainId, contractAddress } = normalizeCursorContextV4(context);
      await pool.query(
        `
          INSERT INTO indexer_cursors (
            chain_id, contract_address, cursor_name, cursor_value, updated_at
          ) VALUES (
            $1, $2, $3, $4, now()
          )
          ON CONFLICT (chain_id, contract_address, cursor_name)
          DO UPDATE SET cursor_value = excluded.cursor_value, updated_at = excluded.updated_at
        `,
        [chainId, contractAddress, cursorName, cursorValue]
      );
    },

    async insertEvidenceRecordV4(record) {
      await pool.query(
        `
          INSERT INTO evidence_records (
            id, product_id_raw, product_id_normalized, object_record_id,
            evidence_uri, evidence_hash, manifest_json, signature_base64,
            public_key_pem, public_key_fingerprint, algorithm, created_at
          ) VALUES (
            $1, $2, $3, $4,
            $5, $6, $7::jsonb, $8,
            $9, $10, $11, $12
          )
          ON CONFLICT (id)
          DO UPDATE SET
            product_id_raw = excluded.product_id_raw,
            product_id_normalized = excluded.product_id_normalized,
            object_record_id = excluded.object_record_id,
            evidence_uri = excluded.evidence_uri,
            evidence_hash = excluded.evidence_hash,
            manifest_json = excluded.manifest_json,
            signature_base64 = excluded.signature_base64,
            public_key_pem = excluded.public_key_pem,
            public_key_fingerprint = excluded.public_key_fingerprint,
            algorithm = excluded.algorithm,
            created_at = excluded.created_at
        `,
        [
          record.id,
          record.productIdRaw ?? null,
          record.productIdNormalized ?? null,
          record.objectRecordId,
          record.evidenceUri,
          record.evidenceHash,
          JSON.stringify(record.manifest),
          record.signatureBase64,
          record.publicKeyPem,
          getPublicKeyFingerprintV4(record.publicKeyPem),
          record.algorithm,
          record.createdAt
        ]
      );
      return this.getEvidenceRecordByIdV4(record.id);
    },

    async getEvidenceRecordByIdV4(recordId) {
      const result = await pool.query(
        `
          SELECT *
          FROM evidence_records
          WHERE id = $1
        `,
        [recordId]
      );
      return mapEvidenceRecordRowV4(result.rows[0]);
    },

    async insertFinanceLedgerEventV5(event, context = {}) {
      const base = getFinanceEventBaseParamsV5(event);
      const payload = event.payload || {};
      const { chainId, contractAddress } = normalizeContractContextV4(context);

      if (!base.productId || !event.eventName) return;

      if (event.eventName === "ProductCustomerAssignedV5") {
        await pool.query(
          `
            INSERT INTO payment_escrows (
              chain_id, contract_address, product_id_normalized, customer_address, updated_at
            ) VALUES (
              $1, $2, $3, $4, $5
            )
            ON CONFLICT (chain_id, contract_address, product_id_normalized)
            DO UPDATE SET
              customer_address = excluded.customer_address,
              updated_at = excluded.updated_at
          `,
          [chainId, contractAddress, base.productId, payload.customer, base.timestamp]
        );
        return;
      }

      if (event.eventName === "PaymentCustodianConfiguredV5") {
        await pool.query(
          `
            INSERT INTO payment_escrows (
              chain_id, contract_address, product_id_normalized, customer_address,
              custodian_address, updated_at
            ) VALUES (
              $1, $2, $3, '0x0000000000000000000000000000000000000000',
              $4, $5
            )
            ON CONFLICT (chain_id, contract_address, product_id_normalized)
            DO UPDATE SET
              custodian_address = excluded.custodian_address,
              updated_at = excluded.updated_at
          `,
          [chainId, contractAddress, base.productId, payload.custodian, base.timestamp]
        );
        return;
      }

      if (event.eventName === "CustomerPaymentFundedV5") {
        await pool.query(
          `
            INSERT INTO payment_escrows (
              chain_id, contract_address, product_id_normalized, customer_address,
              payment_reserve_wei, customer_unallocated_units, updated_at
            ) VALUES (
              $1, $2, $3, $4,
              $5, $6, $7
            )
            ON CONFLICT (chain_id, contract_address, product_id_normalized)
            DO UPDATE SET
              customer_address = excluded.customer_address,
              payment_reserve_wei = excluded.payment_reserve_wei,
              customer_unallocated_units = payment_escrows.customer_unallocated_units + excluded.customer_unallocated_units,
              updated_at = excluded.updated_at
          `,
          [
            chainId,
            contractAddress,
            base.productId,
            payload.customer,
            payload.paymentReserveWei,
            payload.mintedUnits,
            base.timestamp
          ]
        );
        return;
      }

      if (event.eventName === "PaymentUnitsAllocatedV5") {
        await pool.query(
          `
            INSERT INTO payment_allocations (
              chain_id, contract_address, product_id_normalized,
              participant_address, operator_address,
              units, custodial, released, tx_hash, block_number, log_index,
              created_at
            ) VALUES (
              $1, $2, $3,
              $4, $5,
              $6, $7, $8, $9, $10, $11,
              $12
            )
            ON CONFLICT (chain_id, contract_address, tx_hash, log_index) DO NOTHING
          `,
          [
            chainId,
            contractAddress,
            base.productId,
            payload.participant,
            payload.operator,
            payload.units,
            payload.custodial,
            !payload.custodial,
            base.txHash,
            base.blockNumber,
            base.logIndex,
            base.timestamp
          ]
        );
        return;
      }

      if (event.eventName === "CustodiedPaymentReleasedV5") {
        await pool.query(
          `
            INSERT INTO payment_allocations (
              chain_id, contract_address, product_id_normalized,
              participant_address, operator_address,
              units, custodial, released, tx_hash, block_number, log_index,
              created_at
            ) VALUES (
              $1, $2, $3,
              $4, $5,
              $6, true, true, $7, $8, $9,
              $10
            )
            ON CONFLICT (chain_id, contract_address, tx_hash, log_index) DO NOTHING
          `,
          [
            chainId,
            contractAddress,
            base.productId,
            payload.participant,
            payload.custodian,
            payload.units,
            base.txHash,
            base.blockNumber,
            base.logIndex,
            base.timestamp
          ]
        );
        return;
      }

      if (event.eventName === "PaymentUnitsRedeemedV5") {
        await pool.query(
          `
            INSERT INTO payment_redemptions (
              chain_id, contract_address, product_id_normalized,
              redeemer_address, redemption_type, burned_units, redeemed_wei,
              tx_hash, block_number, log_index, created_at
            ) VALUES (
              $1, $2, $3,
              $4, 'participant', $5, $6,
              $7, $8, $9, $10
            )
            ON CONFLICT (chain_id, contract_address, tx_hash, log_index) DO NOTHING
          `,
          [
            chainId,
            contractAddress,
            base.productId,
            payload.participant,
            payload.burnedUnits,
            payload.redeemedWei,
            base.txHash,
            base.blockNumber,
            base.logIndex,
            base.timestamp
          ]
        );
        return;
      }

      if (event.eventName === "CustomerPaymentRefundedV5") {
        await pool.query(
          `
            INSERT INTO payment_redemptions (
              chain_id, contract_address, product_id_normalized,
              redeemer_address, redemption_type, burned_units, redeemed_wei,
              tx_hash, block_number, log_index, created_at
            ) VALUES (
              $1, $2, $3,
              $4, 'customer_refund', $5, $6,
              $7, $8, $9, $10
            )
            ON CONFLICT (chain_id, contract_address, tx_hash, log_index) DO NOTHING
          `,
          [
            chainId,
            contractAddress,
            base.productId,
            payload.customer,
            payload.burnedUnits,
            payload.refundedWei,
            base.txHash,
            base.blockNumber,
            base.logIndex,
            base.timestamp
          ]
        );
        return;
      }

      if (event.eventName === "InvestmentTermsConfiguredV5") {
        await pool.query(
          `
            INSERT INTO investment_terms (
              chain_id, contract_address, product_id_normalized,
              base_price_wei, slope_wei,
              capital_receiver_address, configured_tx_hash, configured_at
            ) VALUES (
              $1, $2, $3,
              $4, $5,
              $6, $7, $8
            )
            ON CONFLICT (chain_id, contract_address, product_id_normalized)
            DO UPDATE SET
              base_price_wei = excluded.base_price_wei,
              slope_wei = excluded.slope_wei,
              capital_receiver_address = excluded.capital_receiver_address,
              configured_tx_hash = excluded.configured_tx_hash,
              configured_at = excluded.configured_at
          `,
          [
            chainId,
            contractAddress,
            base.productId,
            payload.basePriceWei,
            payload.slopeWei,
            payload.capitalReceiver,
            base.txHash,
            base.timestamp
          ]
        );
        return;
      }

      if (event.eventName === "ProductInvestmentMintedV5") {
        await pool.query(
          `
            INSERT INTO investment_mints (
              chain_id, contract_address, product_id_normalized,
              investor_address, invested_wei,
              minted_units, total_units_outstanding_after, tx_hash,
              block_number, log_index, created_at
            ) VALUES (
              $1, $2, $3,
              $4, $5,
              $6, $7, $8,
              $9, $10, $11
            )
            ON CONFLICT (chain_id, contract_address, tx_hash, log_index) DO NOTHING
          `,
          [
            chainId,
            contractAddress,
            base.productId,
            payload.investor,
            payload.investedWei,
            payload.mintedUnits,
            payload.totalUnitsOutstanding,
            base.txHash,
            base.blockNumber,
            base.logIndex,
            base.timestamp
          ]
        );
        return;
      }

      if (event.eventName === "InvestmentCapitalWithdrawnV5") {
        await pool.query(
          `
            INSERT INTO capital_withdrawals (
              chain_id, contract_address, product_id_normalized,
              receiver_address, operator_address,
              amount_wei, tx_hash, block_number, log_index, created_at
            ) VALUES (
              $1, $2, $3,
              $4, $5,
              $6, $7, $8, $9, $10
            )
            ON CONFLICT (chain_id, contract_address, tx_hash, log_index) DO NOTHING
          `,
          [
            chainId,
            contractAddress,
            base.productId,
            payload.receiver,
            payload.operator,
            payload.amountWei,
            base.txHash,
            base.blockNumber,
            base.logIndex,
            base.timestamp
          ]
        );
        return;
      }

      if (event.eventName === "InvestmentReturnDepositedV5") {
        await pool.query(
          `
            INSERT INTO return_pool_deposits (
              chain_id, contract_address, product_id_normalized,
              payer_address, amount_wei,
              return_pool_wei_after, tx_hash, block_number, log_index,
              created_at
            ) VALUES (
              $1, $2, $3,
              $4, $5,
              $6, $7, $8, $9,
              $10
            )
            ON CONFLICT (chain_id, contract_address, tx_hash, log_index) DO NOTHING
          `,
          [
            chainId,
            contractAddress,
            base.productId,
            payload.payer,
            payload.amountWei,
            payload.returnPoolWei,
            base.txHash,
            base.blockNumber,
            base.logIndex,
            base.timestamp
          ]
        );
        return;
      }

      if (event.eventName === "InvestmentUnitsRedeemedV5") {
        await pool.query(
          `
            INSERT INTO investment_redemptions (
              chain_id, contract_address, product_id_normalized,
              investor_address, burned_units,
              redeemed_wei, tx_hash, block_number, log_index, created_at
            ) VALUES (
              $1, $2, $3,
              $4, $5,
              $6, $7, $8, $9, $10
            )
            ON CONFLICT (chain_id, contract_address, tx_hash, log_index) DO NOTHING
          `,
          [
            chainId,
            contractAddress,
            base.productId,
            payload.investor,
            payload.burnedUnits,
            payload.redeemedWei,
            base.txHash,
            base.blockNumber,
            base.logIndex,
            base.timestamp
          ]
        );
      }
    },

    async getServiceSummaryV4(context = {}) {
      const cursorValue = context?.contractAddress
        ? await this.getIndexerStateV4("last_synced_block", context)
        : await this.getLatestIndexerStateV4("last_synced_block");
      const result = await pool.query(`
        SELECT
          (SELECT COUNT(*) FROM object_records) AS "objectCount",
          (SELECT COUNT(*) FROM timeline_items) AS "timelineCount",
          (SELECT COUNT(*) FROM evidence_records) AS "evidenceCount",
          (SELECT COUNT(*) FROM investment_mints) AS "investmentMintCount",
          (SELECT COUNT(*) FROM investment_redemptions) AS "investmentRedemptionCount",
          (SELECT COUNT(*) FROM payment_allocations) AS "paymentAllocationCount"
      `);
      const row = result.rows[0] || {};
      return {
        objectCount: Number(row.objectCount || 0),
        timelineCount: Number(row.timelineCount || 0),
        evidenceCount: Number(row.evidenceCount || 0),
        investmentMintCount: Number(row.investmentMintCount || 0),
        investmentRedemptionCount: Number(row.investmentRedemptionCount || 0),
        paymentAllocationCount: Number(row.paymentAllocationCount || 0),
        lastSyncedBlock: cursorValue
      };
    },

    async getLatestIndexerStateV4(cursorName = "last_synced_block") {
      const result = await pool.query(
        `
          SELECT MAX(cursor_value)::text AS cursor_value
          FROM indexer_cursors
          WHERE cursor_name = $1
        `,
        [cursorName]
      );
      return result.rows[0]?.cursor_value ? String(result.rows[0].cursor_value) : null;
    }
  };
}
