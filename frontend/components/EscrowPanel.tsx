"use client";

import React, { useState } from "react";
import { AlertCircle, HandCoins, Loader2, RefreshCcw, ShieldCheck, Wallet } from "lucide-react";
import { formatEther, parseEther } from "ethers";
import { useWeb3V4 } from "../lib/Web3Context";
import {
  PaymentEscrowStateV5,
  ParticipantPaymentStateV5,
  allocatePaymentUnitsV5,
  approveSupplyChainParticipantV5,
  assignProductCustomerV5,
  fundProductPaymentV5,
  getParticipantPaymentStateV5,
  getPaymentEscrowStateV5,
  redeemPaymentUnitsV5,
  refundUnallocatedCustomerPaymentV5,
  releaseCustodiedPaymentV5,
  revokeSupplyChainParticipantV5,
  setPaymentCustodianV5
} from "../lib/financialContractService";
import { buildPermissionMatrixV4 } from "../lib/roleMatrix";

const EMPTY_ESCROW_STATE_V5: PaymentEscrowStateV5 = {
  customer: "0x0000000000000000000000000000000000000000",
  custodian: "0x0000000000000000000000000000000000000000",
  paymentReserveWei: BigInt(0),
  customerUnallocatedUnits: BigInt(0)
};

const EMPTY_PARTICIPANT_STATE_V5: ParticipantPaymentStateV5 = {
  approved: false,
  releasedUnits: BigInt(0),
  custodiedUnits: BigInt(0)
};

function formatEthV5(value: bigint): string {
  return `${formatEther(value)} ETH`;
}

function parseEthInputV5(value: string, fieldName: string): bigint {
  const trimmedValue = value.trim();
  if (!trimmedValue) {
    throw new Error(`${fieldName} is required.`);
  }
  return parseEther(trimmedValue);
}

function parseUnitsInputV5(value: string, fieldName: string): bigint {
  const trimmedValue = value.trim();
  if (!trimmedValue) {
    throw new Error(`${fieldName} is required.`);
  }
  return BigInt(trimmedValue);
}

function PermissionHintV5({ label, description }: { label: string; description: string }) {
  return (
    <div className="rounded-xl border border-cyan-500/20 bg-cyan-500/10 px-3 py-2 text-xs text-cyan-100">
      <span className="font-semibold text-cyan-200">Allowed: {label}</span>
      <span className="block mt-1 text-cyan-100/80">{description}</span>
    </div>
  );
}

export default function EscrowPanel() {
  const { provider, signer, address, escrowContractAddress, isSepolia, currentRoleProfile } = useWeb3V4();
  const permissions = buildPermissionMatrixV4(currentRoleProfile);

  const [productId, setProductId] = useState("EV-BATTERY-PACK-001");
  const [participantAddress, setParticipantAddress] = useState("");
  const [customerAddress, setCustomerAddress] = useState("");
  const [custodianAddress, setCustodianAddress] = useState("");
  const [fundingEth, setFundingEth] = useState("0.03");
  const [allocationParticipant, setAllocationParticipant] = useState("");
  const [allocationUnits, setAllocationUnits] = useState("");
  const [allocationCustodial, setAllocationCustodial] = useState(true);
  const [releaseParticipant, setReleaseParticipant] = useState("");
  const [releaseUnits, setReleaseUnits] = useState("");
  const [redeemUnits, setRedeemUnits] = useState("");
  const [refundUnits, setRefundUnits] = useState("");
  const [escrowState, setEscrowState] = useState<PaymentEscrowStateV5>(EMPTY_ESCROW_STATE_V5);
  const [participantState, setParticipantState] = useState<ParticipantPaymentStateV5>(EMPTY_PARTICIPANT_STATE_V5);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState("");

  const canConfigureEscrow = permissions.canManageRoles || currentRoleProfile.isManufacturer;

  const ensureReadyV5 = () => {
    if (!productId.trim()) {
      throw new Error("Please enter the product ID first.");
    }
    if (!signer || !address || !escrowContractAddress) {
      throw new Error("Please connect your wallet and enter the Escrow module contract address first.");
    }
    if (!isSepolia) {
      throw new Error("Please switch to Sepolia before submitting escrow transactions.");
    }
  };

  const loadEscrowState = async () => {
    if (!provider || !escrowContractAddress || !productId.trim()) {
      setFeedback("Please connect wallet, set the Escrow module contract address, and enter a Product ID before loading escrow state.");
      return;
    }

    try {
      setLoading(true);
      setFeedback("Loading escrow state from the contract...");
      const nextEscrowState = await getPaymentEscrowStateV5(provider, escrowContractAddress, productId);
      setEscrowState(nextEscrowState);

      if (participantAddress.trim()) {
        const nextParticipantState = await getParticipantPaymentStateV5(
          provider,
          escrowContractAddress,
          productId,
          participantAddress.trim()
        );
        setParticipantState(nextParticipantState);
      } else {
        setParticipantState(EMPTY_PARTICIPANT_STATE_V5);
      }

      setFeedback("Escrow state loaded.");
    } catch (error: any) {
      setFeedback(error?.reason || error?.message || "Failed to load escrow state.");
    } finally {
      setLoading(false);
    }
  };

  const executeEscrowTx = async (action: () => Promise<unknown>, successMessage: string) => {
    try {
      ensureReadyV5();
      setLoading(true);
      setFeedback("Submitting escrow transaction, please confirm in your wallet...");
      await action();
      setFeedback(successMessage);
      await loadEscrowState();
    } catch (error: any) {
      setFeedback(error?.reason || error?.message || "Escrow transaction failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="glass-panel p-6 sm:p-8 space-y-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div>
          <h2 className="text-2xl font-bold text-white mb-2">Supply-Chain Payment Escrow (V5)</h2>
          <p className="text-sm text-slate-400 max-w-3xl">
            Demonstrate the customer-to-supply-chain payment flow: bind a customer, fund the payment pool, allocate payment units to approved participants, release custodial balances, and redeem or refund units.
          </p>
        </div>
        <button type="button" onClick={() => void loadEscrowState()} disabled={loading} className="glass-button-muted flex items-center justify-center gap-2">
          {loading ? <Loader2 className="animate-spin" size={16} /> : <RefreshCcw size={16} />}
          Load Escrow State
        </button>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_1.2fr]">
        <section className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1.5">Product ID</label>
            <input className="glass-input" value={productId} onChange={(event) => setProductId(event.target.value)} placeholder="EV-BATTERY-PACK-001" />
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-950/40 p-4 space-y-3">
            <div className="flex items-center gap-2 text-white">
              <Wallet size={16} className="text-cyan-300" />
              <h3 className="font-semibold">Escrow State</h3>
            </div>
            <div className="grid gap-2 text-sm text-slate-300">
              <div className="flex justify-between gap-3">
                <span className="text-slate-400">Customer</span>
                <span className="font-mono text-right break-all">{escrowState.customer}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-slate-400">Custodian</span>
                <span className="font-mono text-right break-all">{escrowState.custodian}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-slate-400">Payment Reserve</span>
                <span className="font-mono">{formatEthV5(escrowState.paymentReserveWei)}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-slate-400">Customer Unallocated Units</span>
                <span className="font-mono">{escrowState.customerUnallocatedUnits.toString()}</span>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-950/40 p-4 space-y-3">
            <div className="flex items-center gap-2 text-white">
              <ShieldCheck size={16} className="text-cyan-300" />
              <h3 className="font-semibold">Participant State</h3>
            </div>
            <input className="glass-input" value={participantAddress} onChange={(event) => setParticipantAddress(event.target.value)} placeholder="Participant address (0x...)" />
            <div className="grid gap-2 text-sm text-slate-300">
              <div className="flex justify-between gap-3">
                <span className="text-slate-400">Approved</span>
                <span className="font-mono">{participantState.approved ? "Yes" : "No"}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-slate-400">Released Units</span>
                <span className="font-mono">{participantState.releasedUnits.toString()}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-slate-400">Custodied Units</span>
                <span className="font-mono">{participantState.custodiedUnits.toString()}</span>
              </div>
            </div>
          </div>
        </section>

        <section className="space-y-4">
          <div className="rounded-2xl border border-slate-800 bg-slate-950/40 p-4 space-y-3">
            <h3 className="font-semibold text-white">1. Bind Customer And Custodian</h3>
            <PermissionHintV5 label="Admin / Manufacturer" description="Use the core owner role to bind the product to an end customer and to prepare the escrow roles." />
            <input className="glass-input" value={customerAddress} onChange={(event) => setCustomerAddress(event.target.value)} placeholder="Customer address (0x...)" />
            <button
              type="button"
              disabled={loading || !canConfigureEscrow}
              onClick={() =>
                void executeEscrowTx(
                  () => assignProductCustomerV5(signer!, escrowContractAddress, { productId, customer: customerAddress.trim() }),
                  "Customer bound to product."
                )
              }
              className="glass-button w-full"
            >
              Assign Customer
            </button>
            <input className="glass-input" value={custodianAddress} onChange={(event) => setCustodianAddress(event.target.value)} placeholder="Custodian address (0x...)" />
            <button
              type="button"
              disabled={loading}
              onClick={() =>
                void executeEscrowTx(
                  () => setPaymentCustodianV5(signer!, escrowContractAddress, { productId, custodian: custodianAddress.trim() }),
                  "Payment custodian updated."
                )
              }
              className="glass-button-muted w-full"
            >
              Set Custodian
            </button>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-950/40 p-4 space-y-3">
            <h3 className="font-semibold text-white">2. Approve Supply-Chain Participant</h3>
            <PermissionHintV5 label="Admin / Manufacturer" description="Only approved participant wallets should receive allocated payment units." />
            <input className="glass-input" value={allocationParticipant} onChange={(event) => setAllocationParticipant(event.target.value)} placeholder="Participant address (0x...)" />
            <div className="grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                disabled={loading || !canConfigureEscrow}
                onClick={() =>
                  void executeEscrowTx(
                    () => approveSupplyChainParticipantV5(signer!, escrowContractAddress, { productId, participant: allocationParticipant.trim() }),
                    "Supply-chain participant approved."
                  )
                }
                className="glass-button"
              >
                Approve Participant
              </button>
              <button
                type="button"
                disabled={loading || !canConfigureEscrow}
                onClick={() =>
                  void executeEscrowTx(
                    () => revokeSupplyChainParticipantV5(signer!, escrowContractAddress, { productId, participant: allocationParticipant.trim() }),
                    "Supply-chain participant revoked."
                  )
                }
                className="glass-button-muted"
              >
                Revoke Participant
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-950/40 p-4 space-y-3">
            <h3 className="font-semibold text-white">3. Fund And Allocate Escrow</h3>
            <PermissionHintV5 label="Customer" description="The bound customer wallet funds the payment pool and allocates units to approved suppliers." />
            <input className="glass-input" value={fundingEth} onChange={(event) => setFundingEth(event.target.value)} placeholder="0.03" />
            <button
              type="button"
              disabled={loading}
              onClick={() =>
                void executeEscrowTx(
                  () =>
                    fundProductPaymentV5(signer!, escrowContractAddress, {
                      productId,
                      preferredCustodian: custodianAddress.trim() || undefined,
                      valueWei: parseEthInputV5(fundingEth, "Funding amount")
                    }),
                  "Escrow payment pool funded."
                )
              }
              className="glass-button w-full"
            >
              Fund Payment Pool
            </button>

            <div className="grid gap-3 sm:grid-cols-[1.3fr_0.9fr]">
              <input className="glass-input" value={allocationParticipant} onChange={(event) => setAllocationParticipant(event.target.value)} placeholder="Participant address (0x...)" />
              <input className="glass-input" value={allocationUnits} onChange={(event) => setAllocationUnits(event.target.value)} placeholder="Units" />
            </div>
            <label className="flex items-center gap-2 text-sm text-slate-300">
              <input type="checkbox" checked={allocationCustodial} onChange={(event) => setAllocationCustodial(event.target.checked)} />
              Allocate as custodial balance
            </label>
            <button
              type="button"
              disabled={loading}
              onClick={() =>
                void executeEscrowTx(
                  () =>
                    allocatePaymentUnitsV5(signer!, escrowContractAddress, {
                      productId,
                      participant: allocationParticipant.trim(),
                      units: parseUnitsInputV5(allocationUnits, "Allocation units"),
                      custodial: allocationCustodial
                    }),
                  "Payment units allocated."
                )
              }
              className="glass-button-muted w-full"
            >
              Allocate Payment Units
            </button>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-slate-950/40 p-4 space-y-3">
            <h3 className="font-semibold text-white">4. Release, Redeem, Refund</h3>
            <PermissionHintV5 label="Custodian / Admin / Participant / Customer" description="Use the release, redeem, and refund actions to complete the customer-to-supply-chain settlement flow." />
            <div className="grid gap-3 sm:grid-cols-[1.3fr_0.9fr]">
              <input className="glass-input" value={releaseParticipant} onChange={(event) => setReleaseParticipant(event.target.value)} placeholder="Participant address (0x...)" />
              <input className="glass-input" value={releaseUnits} onChange={(event) => setReleaseUnits(event.target.value)} placeholder="Units" />
            </div>
            <button
              type="button"
              disabled={loading}
              onClick={() =>
                void executeEscrowTx(
                  () =>
                    releaseCustodiedPaymentV5(signer!, escrowContractAddress, {
                      productId,
                      participant: releaseParticipant.trim(),
                      units: parseUnitsInputV5(releaseUnits, "Release units")
                    }),
                  "Custodied payment units released."
                )
              }
              className="glass-button w-full"
            >
              Release Custodied Units
            </button>

            <div className="grid gap-3 sm:grid-cols-2">
              <input className="glass-input" value={redeemUnits} onChange={(event) => setRedeemUnits(event.target.value)} placeholder="Redeem units" />
              <button
                type="button"
                disabled={loading}
                onClick={() =>
                  void executeEscrowTx(
                    () => redeemPaymentUnitsV5(signer!, escrowContractAddress, { productId, units: parseUnitsInputV5(redeemUnits, "Redeem units") }),
                    "Payment units redeemed."
                  )
                }
                className="glass-button-muted"
              >
                Redeem Payment Units
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <input className="glass-input" value={refundUnits} onChange={(event) => setRefundUnits(event.target.value)} placeholder="Refund units" />
              <button
                type="button"
                disabled={loading}
                onClick={() =>
                  void executeEscrowTx(
                    () =>
                      refundUnallocatedCustomerPaymentV5(signer!, escrowContractAddress, {
                        productId,
                        units: parseUnitsInputV5(refundUnits, "Refund units")
                      }),
                    "Customer refund submitted."
                  )
                }
                className="glass-button-muted"
              >
                Refund Unallocated Units
              </button>
            </div>
          </div>
        </section>
      </div>

      <div className={`rounded-2xl border px-4 py-3 text-sm ${feedback.toLowerCase().includes("failed") || feedback.toLowerCase().includes("error") ? "border-rose-500/30 bg-rose-500/10 text-rose-100" : "border-slate-700/50 bg-slate-900/60 text-slate-200"}`}>
        <div className="flex items-start gap-2">
          {feedback.toLowerCase().includes("failed") || feedback.toLowerCase().includes("error") ? (
            <AlertCircle size={16} className="mt-0.5 text-rose-300" />
          ) : (
            <HandCoins size={16} className="mt-0.5 text-cyan-300" />
          )}
          <span>{feedback || "Load escrow state to inspect the customer reserve, participant approval state, and settlement balances."}</span>
        </div>
      </div>
    </div>
  );
}
