import { BrowserProvider, Contract, ContractRunner, id, isHexString } from "ethers";
import { PRODUCT_PASSPORT_ABI_V5 } from "./contractFinanceABI";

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
  source: string;
}

export function createProductPassportContractV5(contractAddress: string, runner: ContractRunner): Contract {
  return new Contract(contractAddress, PRODUCT_PASSPORT_ABI_V5, runner);
}

export function normalizeProductIdV5(input: string): string {
  return isHexString(input, 32) ? input : id(input);
}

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
    .sort((left: any, right: any) => {
      const blockDiff = Number(left.blockNumber) - Number(right.blockNumber);
      if (blockDiff !== 0) return blockDiff;
      return Number(left.index ?? left.logIndex ?? 0) - Number(right.index ?? right.logIndex ?? 0);
    })
    .map((item: any) => ({
      eventName: String(item.eventName || ""),
      blockNumber: Number(item.blockNumber || 0),
      txHash: String(item.transactionHash || ""),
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
    const blockDiff = left.blockNumber - right.blockNumber;
    if (blockDiff !== 0) return blockDiff;
    return left.txHash.localeCompare(right.txHash);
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
