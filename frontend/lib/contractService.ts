import { BrowserProvider, Contract, ContractRunner, id, isHexString } from "ethers";
import { PRODUCT_PASSPORT_ABI_V4 } from "./contractABI";

/*
 * V4 contract service layer.
 * Notes:
 * - All contract read/write operations, parameter normalization, and history queries flow through this file.
 * - The admin page helpers such as `grant/revoke` and `pause/unpause` are also wrapped here.
 */

export interface ProductViewV4 {
  exists: boolean;
  manufacturer: string;
  metadataURI: string;
  metadataHash: string;
  status: bigint;
  createdAt: bigint;
  updatedAt: bigint;
  traceCount: bigint;
  lastTraceHash: string;
  verified: boolean;
  auditor: string;
  verifiedAt: bigint;
  verificationNote: string;
  verificationURI: string;
  verificationHash: string;
}

export interface RoleProfileV4 {
  isAdmin: boolean;
  isManufacturer: boolean;
  isAuditor: boolean;
  isLogistics: boolean;
  isRetailer: boolean;
}

export interface ProductHistoryItemV4 {
  eventName: string;
  blockNumber: number;
  txHash: string;
  logIndex?: number;
  args: Record<string, unknown>;
}

export type RoleKindV4 = "manufacturer" | "auditor" | "logistics" | "retailer";

const ROLE_METHOD_MAP_V4 = {
  manufacturer: {
    grant: "grantManufacturer",
    revoke: "revokeManufacturer"
  },
  auditor: {
    grant: "grantAuditor",
    revoke: "revokeAuditor"
  },
  logistics: {
    grant: "grantLogistics",
    revoke: "revokeLogistics"
  },
  retailer: {
    grant: "grantRetailer",
    revoke: "revokeRetailer"
  }
} satisfies Record<RoleKindV4, { grant: string; revoke: string }>;

export function createProductPassportContractV4(contractAddress: string, runner: ContractRunner): Contract {
  return new Contract(contractAddress, PRODUCT_PASSPORT_ABI_V4, runner);
}

export function normalizeProductIdV4(input: string): string {
  return isHexString(input, 32) ? input : id(input);
}

export function normalizeHashV4(input: string): string {
  return isHexString(input, 32) ? input : id(input);
}

type ChainHistorySortInputV4 = {
  blockNumber: number;
  txHash?: string;
  transactionHash?: string;
  logIndex?: number;
  index?: number;
};

export function compareChainHistoryItemsV4(
  left: ChainHistorySortInputV4,
  right: ChainHistorySortInputV4
): number {
  const blockDiff = Number(left.blockNumber) - Number(right.blockNumber);
  if (blockDiff !== 0) return blockDiff;

  const leftLogIndex = Number(left.logIndex ?? left.index ?? 0);
  const rightLogIndex = Number(right.logIndex ?? right.index ?? 0);
  if (leftLogIndex !== rightLogIndex) {
    return leftLogIndex - rightLogIndex;
  }

  const leftHash = String(left.txHash || left.transactionHash || "");
  const rightHash = String(right.txHash || right.transactionHash || "");
  return leftHash.localeCompare(rightHash);
}

export async function getProductV4(
  provider: BrowserProvider,
  contractAddress: string,
  productId: string
): Promise<ProductViewV4> {
  const contract = createProductPassportContractV4(contractAddress, provider);
  return (await contract.getProduct(normalizeProductIdV4(productId))) as ProductViewV4;
}

export async function productExistsV4(
  provider: BrowserProvider,
  contractAddress: string,
  productId: string
): Promise<boolean> {
  const contract = createProductPassportContractV4(contractAddress, provider);
  return Boolean(await contract.exists(normalizeProductIdV4(productId)));
}

export async function getRoleProfileV4(
  provider: BrowserProvider,
  contractAddress: string,
  account: string
): Promise<RoleProfileV4> {
  const contract = createProductPassportContractV4(contractAddress, provider);
  const profile = await contract.getRoleProfile(account);
  return {
    isAdmin: Boolean(profile.isAdmin),
    isManufacturer: Boolean(profile.isManufacturer),
    isAuditor: Boolean(profile.isAuditor),
    isLogistics: Boolean(profile.isLogistics),
    isRetailer: Boolean(profile.isRetailer)
  };
}

export async function getContractPausedStateV4(
  provider: BrowserProvider,
  contractAddress: string
): Promise<boolean> {
  const contract = createProductPassportContractV4(contractAddress, provider);
  return Boolean(await contract.paused());
}

export async function loadProductHistoryV4(
  provider: BrowserProvider,
  contractAddress: string,
  productId: string
): Promise<ProductHistoryItemV4[]> {
  const contract = createProductPassportContractV4(contractAddress, provider);
  const productIdBytes32 = normalizeProductIdV4(productId);

  const eventGroups = await Promise.all([
    contract.queryFilter(contract.filters.ProductRegistered(productIdBytes32), 0, "latest"),
    contract.queryFilter(contract.filters.ProductMetadataUpdatedV3(productIdBytes32), 0, "latest"),
    contract.queryFilter(contract.filters.TraceRecordAdded(productIdBytes32), 0, "latest"),
    contract.queryFilter(contract.filters.ProductStatusUpdated(productIdBytes32), 0, "latest"),
    contract.queryFilter(contract.filters.ProductVerified(productIdBytes32), 0, "latest"),
    contract.queryFilter(contract.filters.ProductVerifiedWithURI(productIdBytes32), 0, "latest")
  ]);

  return eventGroups
    .flat()
    .sort(compareChainHistoryItemsV4)
    .map((item: any) => ({
      eventName: String(item.eventName || ""),
      blockNumber: Number(item.blockNumber || 0),
      txHash: String(item.transactionHash || ""),
      logIndex: Number(item.logIndex ?? item.index ?? 0),
      args: Object.fromEntries(
        Object.entries(item.args || {}).filter(([key]) => Number.isNaN(Number(key)))
      )
    }));
}

export async function registerProductV4(
  runner: ContractRunner,
  contractAddress: string,
  params: { productId: string; metadataURI: string; metadataHash: string }
) {
  const contract = createProductPassportContractV4(contractAddress, runner);
  const tx = await contract.registerProduct(
    normalizeProductIdV4(params.productId),
    params.metadataURI,
    normalizeHashV4(params.metadataHash)
  );
  return tx.wait();
}

export async function updateProductMetadataV4(
  runner: ContractRunner,
  contractAddress: string,
  params: { productId: string; metadataURI: string; metadataHash: string }
) {
  const contract = createProductPassportContractV4(contractAddress, runner);
  const tx = await contract.updateProductMetadata(
    normalizeProductIdV4(params.productId),
    params.metadataURI,
    normalizeHashV4(params.metadataHash)
  );
  return tx.wait();
}

export async function updateProductStatusV4(
  runner: ContractRunner,
  contractAddress: string,
  params: { productId: string; newStatus: number }
) {
  const contract = createProductPassportContractV4(contractAddress, runner);
  const tx = await contract.updateProductStatus(normalizeProductIdV4(params.productId), params.newStatus);
  return tx.wait();
}

export async function addTraceRecordV4(
  runner: ContractRunner,
  contractAddress: string,
  params: { productId: string; recordURI: string; recordHash: string }
) {
  const contract = createProductPassportContractV4(contractAddress, runner);
  const tx = await contract.addTraceRecord(
    normalizeProductIdV4(params.productId),
    params.recordURI,
    normalizeHashV4(params.recordHash)
  );
  return tx.wait();
}

export async function verifyProductV4(
  runner: ContractRunner,
  contractAddress: string,
  params: { productId: string; passed: boolean; note: string; evidenceHash: string }
) {
  const contract = createProductPassportContractV4(contractAddress, runner);
  const tx = await contract.verifyProduct(
    normalizeProductIdV4(params.productId),
    params.passed,
    params.note,
    normalizeHashV4(params.evidenceHash)
  );
  return tx.wait();
}

export async function verifyProductWithEvidenceURIV4(
  runner: ContractRunner,
  contractAddress: string,
  params: {
    productId: string;
    passed: boolean;
    note: string;
    evidenceURI: string;
    evidenceHash: string;
  }
) {
  const contract = createProductPassportContractV4(contractAddress, runner);
  const tx = await contract.verifyProductWithEvidenceURI(
    normalizeProductIdV4(params.productId),
    params.passed,
    params.note,
    params.evidenceURI,
    normalizeHashV4(params.evidenceHash)
  );
  return tx.wait();
}

export async function grantRoleV4(
  runner: ContractRunner,
  contractAddress: string,
  roleKind: RoleKindV4,
  targetAddress: string
) {
  const contract = createProductPassportContractV4(contractAddress, runner);
  const tx = await contract[ROLE_METHOD_MAP_V4[roleKind].grant](targetAddress);
  return tx.wait();
}

export async function revokeRoleV4(
  runner: ContractRunner,
  contractAddress: string,
  roleKind: RoleKindV4,
  targetAddress: string
) {
  const contract = createProductPassportContractV4(contractAddress, runner);
  const tx = await contract[ROLE_METHOD_MAP_V4[roleKind].revoke](targetAddress);
  return tx.wait();
}

export async function pauseContractV4(runner: ContractRunner, contractAddress: string) {
  const contract = createProductPassportContractV4(contractAddress, runner);
  const tx = await contract.pause();
  return tx.wait();
}

export async function unpauseContractV4(runner: ContractRunner, contractAddress: string) {
  const contract = createProductPassportContractV4(contractAddress, runner);
  const tx = await contract.unpause();
  return tx.wait();
}
