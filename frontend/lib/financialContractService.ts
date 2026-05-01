import { BrowserProvider, Contract, ContractRunner, Interface, formatEther } from "ethers";
import { compareChainHistoryItemsV4, normalizeProductIdV4 } from "./contractService";
import { PRODUCT_PASSPORT_ABI_V5 } from "./contractFinanceABI";
import { getProductStatusLabelV4 } from "./productStatus";

/*
 * V5 finance contract service layer.
 * Notes:
 * - This layer specifically wraps the V5 payment escrow and investment financing interfaces.
 * - Until there is a dedicated Finance page, scripts, temporary pages, and future components can call into this layer first.
 * - It keeps the V4 parameter normalization approach so the frontend does not need to hand-write `bytes32` values.
 */

export interface PaymentEscrowStateV5 {
  customer: string;
  custodian: string;
  paymentReserveWei: bigint;
  customerUnallocatedUnits: bigint;
}

export interface ParticipantPaymentStateV5 {
  approved: boolean;
  releasedUnits: bigint;
  custodiedUnits: bigint;
}

export interface InvestmentTermsV5 {
  configured: boolean;
  redemptionOpen: boolean;
  capitalReceiver: string;
  basePriceWei: bigint;
  slopeWei: bigint;
  capitalRaisedWei: bigint;
  capitalWithdrawnWei: bigint;
  returnPoolWei: bigint;
  totalUnitsMinted: bigint;
  totalUnitsOutstanding: bigint;
}

export interface InvestorPositionV5 {
  unitsOutstanding: bigint;
  totalInvestedWei: bigint;
  totalRedeemedWei: bigint;
}

export interface ChainHistoryItemV5 {
  eventName: string;
  blockNumber: number;
  txHash: string;
  logIndex?: number;
  source: string;
}

const financeInterfaceV5 = new Interface(PRODUCT_PASSPORT_ABI_V5);

function extractErrorDataV5(error: unknown): string | null {
  const errorRecord = error as {
    data?: unknown;
    error?: { data?: unknown };
    info?: { error?: { data?: unknown }; payload?: { params?: Array<{ data?: unknown }> } };
  };
  const candidates = [
    errorRecord?.data,
    errorRecord?.error?.data,
    errorRecord?.info?.error?.data,
    errorRecord?.info?.payload?.params?.[0]?.data
  ];

  for (const candidate of candidates) {
    if (typeof candidate === "string" && candidate.startsWith("0x")) {
      return candidate;
    }
  }

  return null;
}

function formatFinanceParsedErrorV5(name: string, args: readonly unknown[]): string | null {
  switch (name) {
    case "Unauthorized":
      return "The connected wallet is not allowed to perform this action for the current product. Use an admin wallet or the product's own manufacturer wallet.";
    case "ProductNotFound":
      return "The product ID was not found in the core registry.";
    case "CoreRegistryPaused":
      return "The core registry is paused, so finance actions are temporarily disabled.";
    case "InvalidAmount":
      return "Enter an amount or unit count greater than 0.";
    case "InvalidBondingCurve":
      return "Base price and slope must both be greater than 0.";
    case "InvestmentTermsNotConfigured":
      return "Configure the investment terms before using this action.";
    case "InvestmentTermsLocked":
      return "Investment terms can no longer be changed after units have been minted.";
    case "InvestmentClosedForStatus":
      return `Investment is closed for the current product status: ${getProductStatusLabelV4(args[1] as bigint | number)}.`;
    case "InvestmentQuoteTooLow":
      return "The investment amount is too small to mint any units under the current bonding curve.";
    case "InsufficientWithdrawableCapital":
      return `Only ${formatEther(BigInt(args[1] as bigint))} ETH is currently withdrawable for this product.`;
    case "InvestmentRedemptionClosed":
      return "Investment redemption is not open yet, or the return pool is empty.";
    case "ProductNotReadyForInvestmentRedemption":
      return `Open redemption is only available after delivery. Current product status: ${getProductStatusLabelV4(args[1] as bigint | number)}. Move the product to Sold, Repaired, Recalled, Recycled, or Retired first.`;
    case "InvestmentRedemptionAlreadyOpen":
      return "Investment redemption is already open for this product.";
    case "NoOutstandingInvestmentUnits":
      return "There are no outstanding investment units left for this product.";
    case "InsufficientInvestmentUnits":
      return `This wallet only has ${(args[2] as bigint).toString()} investment units, but ${(args[3] as bigint).toString()} were requested.`;
    case "ProductCustomerNotSet":
      return "Bind a customer to this product before using the escrow flow.";
    case "NotProductCustomer":
      return "Only the bound customer wallet can perform this action.";
    case "InvalidCustodian":
      return "The selected custodian must be an admin or auditor wallet.";
    case "InsufficientPaymentUnits":
      return `This wallet only has ${(args[2] as bigint).toString()} payment units, but ${(args[3] as bigint).toString()} were requested.`;
    case "InsufficientCustodiedUnits":
      return `The participant only has ${(args[2] as bigint).toString()} custodied units, but ${(args[3] as bigint).toString()} were requested.`;
    case "ParticipantNotApproved":
      return "Approve the participant before allocating payment units.";
    case "EthTransferFailed":
      return "The ETH transfer failed on chain. Please retry once the recipient wallet can receive ETH.";
    default:
      return null;
  }
}

export function getFinanceErrorMessageV5(error: unknown, fallback = "Finance transaction failed."): string {
  const encodedError = extractErrorDataV5(error);
  if (encodedError) {
    try {
      const parsedError = financeInterfaceV5.parseError(encodedError);
      if (parsedError) {
        return formatFinanceParsedErrorV5(parsedError.name, parsedError.args) || parsedError.name;
      }
    } catch {
      // Keep the original error fallback path when the payload cannot be decoded.
    }
  }

  if (typeof error === "object" && error) {
    const candidateMessage = (error as { reason?: string; shortMessage?: string; message?: string }).reason
      || (error as { reason?: string; shortMessage?: string; message?: string }).shortMessage
      || (error as { reason?: string; shortMessage?: string; message?: string }).message;
    if (candidateMessage) {
      return String(candidateMessage);
    }
  }

  if (error instanceof Error && error.message) {
    return error.message;
  }

  return fallback;
}

export function createProductPassportContractV5(contractAddress: string, runner: ContractRunner): Contract {
  return new Contract(contractAddress, PRODUCT_PASSPORT_ABI_V5, runner);
}

export const normalizeProductIdV5 = normalizeProductIdV4;

export async function getPaymentEscrowStateV5(
  provider: BrowserProvider,
  contractAddress: string,
  productId: string
): Promise<PaymentEscrowStateV5> {
  const contract = createProductPassportContractV5(contractAddress, provider);
  const state = await contract.getPaymentEscrowStateV5(normalizeProductIdV5(productId));

  return {
    customer: String(state.customer),
    custodian: String(state.custodian),
    paymentReserveWei: BigInt(state.paymentReserveWei),
    customerUnallocatedUnits: BigInt(state.customerUnallocatedUnits)
  };
}

export async function getParticipantPaymentStateV5(
  provider: BrowserProvider,
  contractAddress: string,
  productId: string,
  participant: string
): Promise<ParticipantPaymentStateV5> {
  const contract = createProductPassportContractV5(contractAddress, provider);
  const state = await contract.getParticipantPaymentStateV5(normalizeProductIdV5(productId), participant);

  return {
    approved: Boolean(state.approved),
    releasedUnits: BigInt(state.releasedUnits),
    custodiedUnits: BigInt(state.custodiedUnits)
  };
}

export async function getInvestmentTermsV5(
  provider: BrowserProvider,
  contractAddress: string,
  productId: string
): Promise<InvestmentTermsV5> {
  const contract = createProductPassportContractV5(contractAddress, provider);
  const terms = await contract.getInvestmentTermsV5(normalizeProductIdV5(productId));

  return {
    configured: Boolean(terms.configured),
    redemptionOpen: Boolean(terms.redemptionOpen),
    capitalReceiver: String(terms.capitalReceiver),
    basePriceWei: BigInt(terms.basePriceWei),
    slopeWei: BigInt(terms.slopeWei),
    capitalRaisedWei: BigInt(terms.capitalRaisedWei),
    capitalWithdrawnWei: BigInt(terms.capitalWithdrawnWei),
    returnPoolWei: BigInt(terms.returnPoolWei),
    totalUnitsMinted: BigInt(terms.totalUnitsMinted),
    totalUnitsOutstanding: BigInt(terms.totalUnitsOutstanding)
  };
}

export async function getInvestorPositionV5(
  provider: BrowserProvider,
  contractAddress: string,
  productId: string,
  investor: string
): Promise<InvestorPositionV5> {
  const contract = createProductPassportContractV5(contractAddress, provider);
  const position = await contract.getInvestorPositionV5(normalizeProductIdV5(productId), investor);

  return {
    unitsOutstanding: BigInt(position.unitsOutstanding),
    totalInvestedWei: BigInt(position.totalInvestedWei),
    totalRedeemedWei: BigInt(position.totalRedeemedWei)
  };
}

export async function quoteInvestmentUnitsV5(
  provider: BrowserProvider,
  contractAddress: string,
  productId: string,
  investmentWei: bigint
): Promise<bigint> {
  const contract = createProductPassportContractV5(contractAddress, provider);
  return BigInt(await contract.quoteInvestmentUnitsV5(normalizeProductIdV5(productId), investmentWei));
}

export async function previewInvestmentRedemptionV5(
  provider: BrowserProvider,
  contractAddress: string,
  productId: string,
  units: bigint
): Promise<bigint> {
  const contract = createProductPassportContractV5(contractAddress, provider);
  return BigInt(await contract.previewInvestmentRedemptionV5(normalizeProductIdV5(productId), units));
}

export async function getAvailableInvestmentCapitalV5(
  provider: BrowserProvider,
  contractAddress: string,
  productId: string
): Promise<bigint> {
  const contract = createProductPassportContractV5(contractAddress, provider);
  return BigInt(await contract.getAvailableInvestmentCapitalV5(normalizeProductIdV5(productId)));
}

async function loadHistoryFromContractV5(
  provider: BrowserProvider,
  contractAddress: string,
  productId: string,
  eventNames: readonly string[],
  source: string
): Promise<ChainHistoryItemV5[]> {
  const contract = createProductPassportContractV5(contractAddress, provider);
  const productIdBytes32 = normalizeProductIdV5(productId);

  const logs = await Promise.all(
    eventNames.map(async (eventName) => {
      const filterFactory = (contract.filters as Record<string, (...args: any[]) => any>)[eventName];
      if (typeof filterFactory !== "function") {
        return [];
      }
      return contract.queryFilter(filterFactory(productIdBytes32) as any, 0, "latest");
    })
  );

  return logs
    .flat()
    .sort(compareChainHistoryItemsV4)
    .map((item: any) => ({
      eventName: String(item.eventName || ""),
      blockNumber: Number(item.blockNumber || 0),
      txHash: String(item.transactionHash || ""),
      logIndex: Number(item.logIndex ?? item.index ?? 0),
      source
    }));
}

export async function loadFinanceHistoryV5(
  provider: BrowserProvider,
  escrowContractAddress: string | null | undefined,
  investmentContractAddress: string | null | undefined,
  productId: string
): Promise<ChainHistoryItemV5[]> {
  const historyGroups: Promise<ChainHistoryItemV5[]>[] = [];

  if (escrowContractAddress) {
    historyGroups.push(
      loadHistoryFromContractV5(
        provider,
        escrowContractAddress,
        productId,
        [
          "ProductCustomerAssignedV5",
          "PaymentCustodianConfiguredV5",
          "SupplyChainParticipantApprovedV5",
          "SupplyChainParticipantRevokedV5",
          "CustomerPaymentFundedV5",
          "PaymentUnitsAllocatedV5",
          "CustodiedPaymentReleasedV5",
          "PaymentUnitsRedeemedV5",
          "CustomerPaymentRefundedV5"
        ],
        "escrow"
      )
    );
  }

  if (investmentContractAddress) {
    historyGroups.push(
      loadHistoryFromContractV5(
        provider,
        investmentContractAddress,
        productId,
        [
          "InvestmentTermsConfiguredV5",
          "ProductInvestmentMintedV5",
          "InvestmentCapitalWithdrawnV5",
          "InvestmentReturnDepositedV5",
          "InvestmentRedemptionOpenedV5",
          "InvestmentUnitsRedeemedV5"
        ],
        "investment"
      )
    );
  }

  return (await Promise.all(historyGroups)).flat().sort((left, right) => {
    return compareChainHistoryItemsV4(left, right);
  });
}

export async function assignProductCustomerV5(
  runner: ContractRunner,
  contractAddress: string,
  params: { productId: string; customer: string }
) {
  const contract = createProductPassportContractV5(contractAddress, runner);
  const tx = await contract.assignProductCustomerV5(normalizeProductIdV5(params.productId), params.customer);
  return tx.wait();
}

export async function setPaymentCustodianV5(
  runner: ContractRunner,
  contractAddress: string,
  params: { productId: string; custodian: string }
) {
  const contract = createProductPassportContractV5(contractAddress, runner);
  const tx = await contract.setPaymentCustodianV5(normalizeProductIdV5(params.productId), params.custodian);
  return tx.wait();
}

export async function approveSupplyChainParticipantV5(
  runner: ContractRunner,
  contractAddress: string,
  params: { productId: string; participant: string }
) {
  const contract = createProductPassportContractV5(contractAddress, runner);
  const tx = await contract.approveSupplyChainParticipantV5(
    normalizeProductIdV5(params.productId),
    params.participant
  );
  return tx.wait();
}

export async function revokeSupplyChainParticipantV5(
  runner: ContractRunner,
  contractAddress: string,
  params: { productId: string; participant: string }
) {
  const contract = createProductPassportContractV5(contractAddress, runner);
  const tx = await contract.revokeSupplyChainParticipantV5(
    normalizeProductIdV5(params.productId),
    params.participant
  );
  return tx.wait();
}

export async function fundProductPaymentV5(
  runner: ContractRunner,
  contractAddress: string,
  params: { productId: string; preferredCustodian?: string; valueWei: bigint }
) {
  const contract = createProductPassportContractV5(contractAddress, runner);
  const tx = await contract.fundProductPaymentV5(
    normalizeProductIdV5(params.productId),
    params.preferredCustodian || "0x0000000000000000000000000000000000000000",
    { value: params.valueWei }
  );
  return tx.wait();
}

export async function allocatePaymentUnitsV5(
  runner: ContractRunner,
  contractAddress: string,
  params: { productId: string; participant: string; units: bigint; custodial: boolean }
) {
  const contract = createProductPassportContractV5(contractAddress, runner);
  const tx = await contract.allocatePaymentUnitsV5(
    normalizeProductIdV5(params.productId),
    params.participant,
    params.units,
    params.custodial
  );
  return tx.wait();
}

export async function releaseCustodiedPaymentV5(
  runner: ContractRunner,
  contractAddress: string,
  params: { productId: string; participant: string; units: bigint }
) {
  const contract = createProductPassportContractV5(contractAddress, runner);
  const tx = await contract.releaseCustodiedPaymentV5(
    normalizeProductIdV5(params.productId),
    params.participant,
    params.units
  );
  return tx.wait();
}

export async function redeemPaymentUnitsV5(
  runner: ContractRunner,
  contractAddress: string,
  params: { productId: string; units: bigint }
) {
  const contract = createProductPassportContractV5(contractAddress, runner);
  const tx = await contract.redeemPaymentUnitsV5(normalizeProductIdV5(params.productId), params.units);
  return tx.wait();
}

export async function refundUnallocatedCustomerPaymentV5(
  runner: ContractRunner,
  contractAddress: string,
  params: { productId: string; units: bigint }
) {
  const contract = createProductPassportContractV5(contractAddress, runner);
  const tx = await contract.refundUnallocatedCustomerPaymentV5(
    normalizeProductIdV5(params.productId),
    params.units
  );
  return tx.wait();
}

export async function configureInvestmentTermsV5(
  runner: ContractRunner,
  contractAddress: string,
  params: {
    productId: string;
    basePriceWei: bigint;
    slopeWei: bigint;
    capitalReceiver?: string;
  }
) {
  const contract = createProductPassportContractV5(contractAddress, runner);
  const tx = await contract.configureInvestmentTermsV5(
    normalizeProductIdV5(params.productId),
    params.basePriceWei,
    params.slopeWei,
    params.capitalReceiver || "0x0000000000000000000000000000000000000000"
  );
  return tx.wait();
}

export async function investInProductV5(
  runner: ContractRunner,
  contractAddress: string,
  params: { productId: string; valueWei: bigint }
) {
  const contract = createProductPassportContractV5(contractAddress, runner);
  const tx = await contract.investInProductV5(normalizeProductIdV5(params.productId), {
    value: params.valueWei
  });
  return tx.wait();
}

export async function withdrawInvestmentCapitalV5(
  runner: ContractRunner,
  contractAddress: string,
  params: { productId: string; amountWei: bigint }
) {
  const contract = createProductPassportContractV5(contractAddress, runner);
  const tx = await contract.withdrawInvestmentCapitalV5(
    normalizeProductIdV5(params.productId),
    params.amountWei
  );
  return tx.wait();
}

export async function depositInvestmentReturnV5(
  runner: ContractRunner,
  contractAddress: string,
  params: { productId: string; valueWei: bigint }
) {
  const contract = createProductPassportContractV5(contractAddress, runner);
  const tx = await contract.depositInvestmentReturnV5(normalizeProductIdV5(params.productId), {
    value: params.valueWei
  });
  return tx.wait();
}

export async function openInvestmentRedemptionV5(
  runner: ContractRunner,
  contractAddress: string,
  params: { productId: string }
) {
  const contract = createProductPassportContractV5(contractAddress, runner);
  const tx = await contract.openInvestmentRedemptionV5(normalizeProductIdV5(params.productId));
  return tx.wait();
}

export async function redeemInvestmentUnitsV5(
  runner: ContractRunner,
  contractAddress: string,
  params: { productId: string; units: bigint }
) {
  const contract = createProductPassportContractV5(contractAddress, runner);
  const tx = await contract.redeemInvestmentUnitsV5(normalizeProductIdV5(params.productId), params.units);
  return tx.wait();
}
