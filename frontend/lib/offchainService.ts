import { getStoredAdminApiKeyV4 } from "./runtimeConfig";

/*
 * V4 off-chain service client layer.
 * Notes:
 * - All HTTP traffic between the frontend and `services` goes through this file.
 * - In addition to metadata and trace handling, it also covers evidence upload, verification, system summaries, and indexer status reads.
 */

export interface PrepareMetadataRequestV4 {
  productId: string;
  manufacturerAddress: string;
  metadata: Record<string, unknown>;
}

export interface PrepareMetadataResponseV4 {
  metadataURI: string;
  metadataHash: string;
  cid: string;
  storageMode: string;
}

export interface PrepareTraceRequestV4 {
  productId: string;
  tracePayload: Record<string, unknown>;
}

export interface PrepareTraceResponseV4 {
  recordURI: string;
  recordHash: string;
  cid: string;
  storageMode: string;
}

export interface TimelineItemV4 {
  type: string;
  txHash: string;
  blockNumber: number;
  logIndex?: number;
  timestamp: string;
  payload: Record<string, unknown>;
  source?: string;
}

export interface EvidenceUploadResponseV4 {
  recordId: string;
  evidenceURI: string;
  evidenceHash: string;
  fileName: string;
  mimeType: string;
  signatureBase64: string;
  publicKeyPem: string;
  manifest: Record<string, unknown>;
  verifyEndpoint: string;
  stored: boolean;
}

export interface EvidenceVerifyResponseV4 {
  valid: boolean;
  manifestHash: string;
  verifiedAt: string;
}

export interface HealthResponseV4 {
  ok: boolean;
  service: string;
  publicBaseUrl: string;
  indexer: IndexerStatusV4;
}

export interface IndexerStatusV4 {
  enabled: boolean;
  contractAddress: string | null;
  rpcUrl: string | null;
  lastRunAt: string | null;
  lastSyncedBlock: string | null;
  lastIndexedEvents: number;
  healthy: boolean;
  lastError: string | null;
  syncInProgress: boolean;
}

export interface AdminSummaryResponseV4 {
  service: string;
  publicBaseUrl: string;
  allowedOrigins: string[];
  summary: {
    objectCount: number;
    timelineCount: number;
    evidenceCount: number;
    lastSyncedBlock: number | null;
  };
  indexer: IndexerStatusV4;
  signer: {
    algorithm: string;
    publicKeyPem: string;
  };
}

async function jsonFetchV4<T>(
  url: string,
  init: RequestInit,
  options: { includeAdminAuth?: boolean } = {}
): Promise<T> {
  const headers = new Headers(init.headers || undefined);
  if (!(init.body instanceof FormData) && !headers.has("content-type")) {
    headers.set("content-type", "application/json");
  }

  if (options.includeAdminAuth) {
    const adminApiKey = getStoredAdminApiKeyV4();
    if (adminApiKey && !headers.has("x-admin-key") && !headers.has("authorization")) {
      headers.set("x-admin-key", adminApiKey);
    }
  }

  const response = await fetch(url, {
    ...init,
    headers
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Off-chain service request failed: ${response.status} ${text}`);
  }

  return (await response.json()) as T;
}

export async function prepareMetadataV4(
  baseUrl: string,
  request: PrepareMetadataRequestV4
): Promise<PrepareMetadataResponseV4> {
  return jsonFetchV4(`${baseUrl}/v4/metadata/prepare`, {
    method: "POST",
    body: JSON.stringify(request)
  }, { includeAdminAuth: true });
}

export async function prepareMetadataFromJsonV4(
  baseUrl: string,
  request: {
    productId: string;
    manufacturerAddress: string;
    metadataJson: string;
  }
): Promise<PrepareMetadataResponseV4> {
  const metadata = JSON.parse(request.metadataJson) as Record<string, unknown>;
  return prepareMetadataV4(baseUrl, {
    productId: request.productId,
    manufacturerAddress: request.manufacturerAddress,
    metadata
  });
}

export async function prepareTraceV4(
  baseUrl: string,
  request: PrepareTraceRequestV4
): Promise<PrepareTraceResponseV4> {
  return jsonFetchV4(`${baseUrl}/v4/trace/prepare`, {
    method: "POST",
    body: JSON.stringify(request)
  }, { includeAdminAuth: true });
}

export async function getProductTimelineV4(
  baseUrl: string,
  productId: string,
  options?: { chainId?: number; contractAddress?: string | string[] }
): Promise<TimelineItemV4[]> {
  const query = new URLSearchParams();
  if (options?.chainId != null) {
    query.set("chainId", String(options.chainId));
  }
  if (options?.contractAddress) {
    const contractValues = Array.isArray(options.contractAddress)
      ? options.contractAddress
      : [options.contractAddress];
    const normalized = contractValues.map((item) => String(item).trim()).filter(Boolean);
    if (normalized.length > 0) {
      query.set("contractAddress", normalized.join(","));
    }
  }
  const querySuffix = query.size > 0 ? `?${query.toString()}` : "";

  return jsonFetchV4(`${baseUrl}/v4/products/${encodeURIComponent(productId)}/timeline${querySuffix}`, {
    method: "GET"
  });
}

export async function uploadEvidenceFileV4(
  baseUrl: string,
  request: {
    productId: string;
    operatorAddress?: string;
    file: File;
  }
): Promise<EvidenceUploadResponseV4> {
  const formData = new FormData();
  formData.append("productId", request.productId);
  if (request.operatorAddress) {
    formData.append("operatorAddress", request.operatorAddress);
  }
  formData.append("file", request.file);

  return jsonFetchV4(`${baseUrl}/v4/evidence/upload`, {
    method: "POST",
    body: formData
  }, { includeAdminAuth: true });
}

export async function verifyEvidenceSignatureV4(
  baseUrl: string,
  request: { recordId?: string; manifest?: Record<string, unknown>; signatureBase64?: string; publicKeyPem?: string }
): Promise<EvidenceVerifyResponseV4> {
  return jsonFetchV4(`${baseUrl}/v4/evidence/verify`, {
    method: "POST",
    body: JSON.stringify(request)
  });
}

export async function getHealthV4(baseUrl: string): Promise<HealthResponseV4> {
  return jsonFetchV4(`${baseUrl}/v4/health`, { method: "GET" });
}

export async function getIndexerStatusV4(baseUrl: string): Promise<IndexerStatusV4> {
  return jsonFetchV4(`${baseUrl}/v4/admin/indexer/status`, { method: "GET" }, { includeAdminAuth: true });
}

export async function getAdminSummaryV4(baseUrl: string): Promise<AdminSummaryResponseV4> {
  return jsonFetchV4(`${baseUrl}/v4/admin/summary`, { method: "GET" }, { includeAdminAuth: true });
}
