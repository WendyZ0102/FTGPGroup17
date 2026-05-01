"use client";

import React, { useState } from "react";
import { parseEther } from "ethers";
import { AlertCircle, Banknote, CircleDollarSign, ClipboardList, Loader2, RefreshCcw, TrendingUp } from "lucide-react";
import { useWeb3V4 } from "../lib/Web3Context";
import { getProductV4, ProductViewV4 } from "../lib/contractService";
import {
  InvestmentTermsV5,
  InvestorPositionV5,
  configureInvestmentTermsV5,
  depositInvestmentReturnV5,
  getAvailableInvestmentCapitalV5,
  getFinanceErrorMessageV5,
  getInvestmentTermsV5,
  getInvestorPositionV5,
  investInProductV5,
  openInvestmentRedemptionV5,
  previewInvestmentRedemptionV5,
  quoteInvestmentUnitsV5,
  redeemInvestmentUnitsV5,
  withdrawInvestmentCapitalV5
} from "../lib/financialContractService";
import { getProductStatusLabelV4, isPostDeliveryStatusV5 } from "../lib/productStatus";
import { buildPermissionMatrixV4 } from "../lib/roleMatrix";
import { PermissionHintV5, formatEthV5, parseEthInputV5, parseUnitsInputV5 } from "./financeShared";

/*
 * V5 finance panel.
 * Notes:
 * - This page focuses on the investment-financing loop for the final demo.
 * - Payment escrow helpers already exist in `financialContractService`; the UI here starts with investment because it is the project's clearest FinTech story.
 */

const EMPTY_TERMS_V5: InvestmentTermsV5 = {
  configured: false,
  redemptionOpen: false,
  capitalReceiver: "0x0000000000000000000000000000000000000000",
  basePriceWei: BigInt(0),
  slopeWei: BigInt(0),
  capitalRaisedWei: BigInt(0),
  capitalWithdrawnWei: BigInt(0),
  returnPoolWei: BigInt(0),
  totalUnitsMinted: BigInt(0),
  totalUnitsOutstanding: BigInt(0)
};

const EMPTY_POSITION_V5: InvestorPositionV5 = {
  unitsOutstanding: BigInt(0),
  totalInvestedWei: BigInt(0),
  totalRedeemedWei: BigInt(0)
};

const DEMO_STEPS_V5 = [
  "Admin grants the manufacturer role to the manufacturer wallet.",
  "Manufacturer registers EV-BATTERY-PACK-001 and prepares battery metadata.",
  "Auditor uploads evidence and verifies the product.",
  "Manufacturer configures the bonding curve on this Finance tab.",
  "Investor funds production and receives investment units.",
  "Manufacturer withdraws operating capital.",
  "Manufacturer updates the product status to Sold on the Manage tab.",
  "Manufacturer deposits the return pool and opens redemption.",
  "Investor redeems investment units from the return pool."
];

const DEMO_VALUES_V5 = [
  ["Product ID", "EV-BATTERY-PACK-001"],
  ["Base price", "0.001 ETH"],
  ["Slope", "0.000001 ETH"],
  ["Investor deposit", "0.05 ETH"],
  ["Capital withdrawal", "0.02 ETH"],
  ["Return pool deposit", "0.06 ETH"]
];
export default function FinancePanel() {
  const { provider, signer, address, coreContractAddress, investmentContractAddress, isSepolia, currentRoleProfile } = useWeb3V4();
  const permissions = buildPermissionMatrixV4(currentRoleProfile);

  const [productId, setProductId] = useState("EV-BATTERY-PACK-001");
  const [basePriceEth, setBasePriceEth] = useState("0.001");
  const [slopeEth, setSlopeEth] = useState("0.000001");
  const [capitalReceiver, setCapitalReceiver] = useState("");
  const [investEth, setInvestEth] = useState("0.05");
  const [withdrawEth, setWithdrawEth] = useState("0.02");
  const [returnEth, setReturnEth] = useState("0.06");
  const [redeemUnits, setRedeemUnits] = useState("");
  const [product, setProduct] = useState<ProductViewV4 | null>(null);
  const [terms, setTerms] = useState<InvestmentTermsV5>(EMPTY_TERMS_V5);
  const [position, setPosition] = useState<InvestorPositionV5>(EMPTY_POSITION_V5);
  const [availableCapitalWei, setAvailableCapitalWei] = useState<bigint>(BigInt(0));
  const [quotedUnits, setQuotedUnits] = useState<bigint | null>(null);
  const [previewRedeemWei, setPreviewRedeemWei] = useState<bigint | null>(null);
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState("");

  const canConfigureTerms = permissions.canManageRoles || currentRoleProfile.isManufacturer;
  const canOpenRedemption = permissions.canManageRoles || currentRoleProfile.isManufacturer;
  const loadedProductStatusLabel = product ? getProductStatusLabelV4(product.status) : "Not loaded";
  const canWithdrawCapital = permissions.canManageRoles
    || currentRoleProfile.isManufacturer
    || Boolean(
      address &&
      terms.capitalReceiver &&
      terms.capitalReceiver !== "0x0000000000000000000000000000000000000000" &&
      address.toLowerCase() === terms.capitalReceiver.toLowerCase()
    );

  const ensureReadyV5 = () => {
    if (!productId.trim()) {
      throw new Error("Please enter the product ID first.");
    }
    if (!signer || !address || !investmentContractAddress) {
      throw new Error("Please connect your wallet and enter the Investment module contract address first.");
    }
    if (!isSepolia) {
      throw new Error("Please switch to Sepolia before submitting finance transactions.");
    }
  };

  const loadProductContextV5 = async (): Promise<ProductViewV4> => {
    if (!provider || !coreContractAddress || !productId.trim()) {
      throw new Error("Please connect wallet, set the Registry contract address, and enter a Product ID before loading finance state.");
    }

    const nextProduct = await getProductV4(provider, coreContractAddress, productId);
    setProduct(nextProduct);
    return nextProduct;
  };

  const ensureCurrentProductManagerV5 = async (actionLabel: string) => {
    const nextProduct = await loadProductContextV5();
    const isProductManufacturer = Boolean(
      address &&
      address.toLowerCase() === nextProduct.manufacturer.toLowerCase()
    );

    if (!permissions.canManageRoles && !isProductManufacturer) {
      throw new Error(`Only an admin or this product's manufacturer can ${actionLabel}.`);
    }

    return nextProduct;
  };

  const loadFinanceState = async (options?: { refreshOnly?: boolean; silent?: boolean }) => {
    if (!provider || !coreContractAddress || !investmentContractAddress || !productId.trim()) {
      if (!options?.silent) {
        setFeedback("Please connect wallet, set the Registry and Investment module contract addresses, and enter a Product ID before loading finance state.");
      }
      return;
    }

    try {
      setLoading(true);
      setFeedback("Loading finance state from the contract...");
      const [nextProduct, nextTerms, nextPosition, nextAvailableCapital] = await Promise.all([
        getProductV4(provider, coreContractAddress, productId),
        getInvestmentTermsV5(provider, investmentContractAddress, productId),
        address ? getInvestorPositionV5(provider, investmentContractAddress, productId, address) : Promise.resolve(EMPTY_POSITION_V5),
        getAvailableInvestmentCapitalV5(provider, investmentContractAddress, productId).catch(() => BigInt(0))
      ]);

      setProduct(nextProduct);
      setTerms(nextTerms);
      setPosition(nextPosition);
      setAvailableCapitalWei(nextAvailableCapital);

      if (!options?.refreshOnly && investEth.trim()) {
        const quote = await quoteInvestmentUnitsV5(provider, investmentContractAddress, productId, parseEther(investEth));
        setQuotedUnits(quote);
      }

      if (!options?.refreshOnly && redeemUnits.trim()) {
        try {
          const preview = await previewInvestmentRedemptionV5(
            provider,
            investmentContractAddress,
            productId,
            parseUnitsInputV5(redeemUnits, "Redeem units")
          );
          setPreviewRedeemWei(preview);
        } catch {
          setPreviewRedeemWei(null);
        }
      } else {
        setPreviewRedeemWei(null);
      }

      if (!options?.refreshOnly && !options?.silent) {
        setFeedback("Finance state loaded.");
      }
    } catch (error: unknown) {
      if (!options?.silent) {
        setFeedback(getFinanceErrorMessageV5(error, "Failed to load finance state."));
      }
    } finally {
      setLoading(false);
    }
  };

  const executeFinanceTx = async (action: () => Promise<unknown>, successMessage: string) => {
    try {
      ensureReadyV5();
      setLoading(true);
      setFeedback("Submitting finance transaction, please confirm in your wallet...");
      await action();
      setFeedback(successMessage);
      await loadFinanceState({ refreshOnly: true, silent: true });
    } catch (error: unknown) {
      setFeedback(getFinanceErrorMessageV5(error));
    } finally {
      setLoading(false);
    }
  };

  const handleConfigureTerms = () => {
    if (!canConfigureTerms) {
      setFeedback("Only an admin or the product manufacturer should configure investment terms.");
      return;
    }

    void (async () => {
      try {
        await ensureCurrentProductManagerV5("configure investment terms");
      } catch (error) {
        setFeedback(getFinanceErrorMessageV5(error, "Unable to verify product ownership."));
        return;
      }

      await executeFinanceTx(
        () =>
          configureInvestmentTermsV5(signer!, investmentContractAddress, {
            productId,
            basePriceWei: parseEthInputV5(basePriceEth, "Base price"),
            slopeWei: parseEthInputV5(slopeEth, "Slope"),
            capitalReceiver: capitalReceiver.trim() || undefined
          }),
        "Investment terms configured."
      );
    })();
  };

  const handleInvest = () => {
    void executeFinanceTx(
      () =>
        investInProductV5(signer!, investmentContractAddress, {
          productId,
          valueWei: parseEthInputV5(investEth, "Investment amount")
        }),
      "Investment submitted and units minted."
    );
  };

  const handleWithdrawCapital = () => {
    if (!canWithdrawCapital) {
      setFeedback("Only an admin, product manufacturer, or capital receiver can withdraw investment capital.");
      return;
    }

    void executeFinanceTx(
      () =>
        withdrawInvestmentCapitalV5(signer!, investmentContractAddress, {
          productId,
          amountWei: parseEthInputV5(withdrawEth, "Withdraw amount")
        }),
      "Investment capital withdrawn."
    );
  };

  const handleDepositReturn = () => {
    void executeFinanceTx(
      () =>
        depositInvestmentReturnV5(signer!, investmentContractAddress, {
          productId,
          valueWei: parseEthInputV5(returnEth, "Return pool amount")
        }),
      "Return pool funded."
    );
  };

  const handleOpenRedemption = () => {
    if (!canOpenRedemption) {
      setFeedback("Only an admin or product manufacturer can open redemption.");
      return;
    }

    void (async () => {
      try {
        const nextProduct = await ensureCurrentProductManagerV5("open redemption");
        if (!isPostDeliveryStatusV5(nextProduct.status)) {
          setFeedback(
            `Open redemption is only available after delivery. Current product status: ${getProductStatusLabelV4(nextProduct.status)}. Move it to Sold, Repaired, Recalled, Recycled, or Retired first.`
          );
          return;
        }
      } catch (error) {
        setFeedback(getFinanceErrorMessageV5(error, "Unable to verify product readiness."));
        return;
      }

      await executeFinanceTx(
        () => openInvestmentRedemptionV5(signer!, investmentContractAddress, { productId }),
        "Investment redemption opened."
      );
    })();
  };

  const handleRedeem = () => {
    void executeFinanceTx(
      () =>
        redeemInvestmentUnitsV5(signer!, investmentContractAddress, {
          productId,
          units: parseUnitsInputV5(redeemUnits, "Redeem units")
        }),
      "Investment units redeemed."
    );
  };

  return (
    <div className="glass-panel p-6 sm:p-8 space-y-6">
      <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
        <div>
          <h2 className="text-2xl font-bold text-white mb-2">Product-Backed Finance</h2>
          <p className="text-sm text-slate-400 max-w-3xl">
            Configure terms, fund products, manage capital, and redeem investment units.
          </p>
        </div>
        <button type="button" onClick={() => void loadFinanceState()} disabled={loading} className="glass-button-muted flex items-center justify-center gap-2">
          {loading ? <Loader2 className="animate-spin" size={16} /> : <RefreshCcw size={16} />}
          Load Finance State
        </button>
      </div>

      <div className="rounded-2xl border border-amber-500/20 bg-amber-500/10 p-4">
        <div className="flex items-center gap-2 text-amber-200 mb-3">
          <ClipboardList size={18} />
          <h3 className="font-semibold">Demo Scenario: Battery Passport Financing</h3>
        </div>
        <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
          <ol className="space-y-2 text-xs text-amber-50/90">
            {DEMO_STEPS_V5.map((step, index) => (
              <li key={step} className="flex gap-2">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-300/20 text-[11px] font-semibold text-amber-100">
                  {index + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
          <div className="rounded-xl border border-amber-300/20 bg-slate-950/40 p-3">
            <div className="font-semibold text-amber-100 text-xs mb-2">Recommended Demo Inputs</div>
            <div className="grid gap-2 text-xs text-amber-50/90">
              {DEMO_VALUES_V5.map(([label, value]) => (
                <div key={label} className="flex justify-between gap-3">
                  <span className="text-amber-100/70">{label}</span>
                  <span className="font-mono text-right">{value}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_1.2fr]">
        <section className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-300 mb-1.5">Product ID</label>
            <input className="glass-input" value={productId} onChange={(event) => setProductId(event.target.value)} placeholder="EV-BATTERY-PACK-001" />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="p-4 rounded-2xl border border-slate-800 bg-slate-900/40">
              <div className="flex items-center gap-2 text-cyan-300 mb-2"><TrendingUp size={16} /> Investment Terms</div>
              <div className="space-y-1 text-xs text-slate-300">
                <p>Configured: {String(terms.configured)}</p>
                <p>Redemption Open: {String(terms.redemptionOpen)}</p>
                <p>Product Status: {loadedProductStatusLabel}</p>
                <p>Base Price: {formatEthV5(terms.basePriceWei)}</p>
                <p>Slope: {formatEthV5(terms.slopeWei)}</p>
                <p className="break-all">Receiver: {terms.capitalReceiver}</p>
              </div>
            </div>

            <div className="p-4 rounded-2xl border border-slate-800 bg-slate-900/40">
              <div className="flex items-center gap-2 text-emerald-300 mb-2"><CircleDollarSign size={16} /> Pool State</div>
              <div className="space-y-1 text-xs text-slate-300">
                <p>Capital Raised: {formatEthV5(terms.capitalRaisedWei)}</p>
                <p>Capital Withdrawn: {formatEthV5(terms.capitalWithdrawnWei)}</p>
                <p>Available Capital: {formatEthV5(availableCapitalWei)}</p>
                <p>Return Pool: {formatEthV5(terms.returnPoolWei)}</p>
              </div>
            </div>
          </div>

          <div className="p-4 rounded-2xl border border-slate-800 bg-slate-900/40">
            <div className="flex items-center gap-2 text-indigo-300 mb-2"><Banknote size={16} /> Current Wallet Position</div>
              <div className="grid gap-2 text-xs text-slate-300 sm:grid-cols-2">
                <p>Total Units Minted: {terms.totalUnitsMinted.toString()}</p>
                <p>Units Outstanding: {terms.totalUnitsOutstanding.toString()}</p>
                <p>Your Units: {position.unitsOutstanding.toString()}</p>
                <p>Your Invested: {formatEthV5(position.totalInvestedWei)}</p>
                <p>Your Redeemed: {formatEthV5(position.totalRedeemedWei)}</p>
                <p>Quote for Investment: {quotedUnits == null ? "n/a" : quotedUnits.toString()}</p>
                <p>Redeem Preview: {previewRedeemWei == null ? "n/a" : formatEthV5(previewRedeemWei)}</p>
                <p className="sm:col-span-2 break-all">Product Manufacturer: {product?.manufacturer || "Load finance state to verify ownership"}</p>
              </div>
            <button type="button" className="glass-button-muted mt-3 text-xs" onClick={() => setRedeemUnits(position.unitsOutstanding.toString())}>
              Use All My Units For Redemption
            </button>
          </div>
        </section>

        <section className="space-y-4">
          <div className="p-4 rounded-2xl border border-slate-800 bg-slate-900/40 space-y-3">
            <h3 className="font-semibold text-white">1. Configure Bonding Curve</h3>
            <PermissionHintV5
              label="Manufacturer / Admin"
              description="Sets the product financing curve and capital receiver. This affects all investors, so it is restricted."
            />
            <div className="grid gap-3 sm:grid-cols-3">
              <input className="glass-input" value={basePriceEth} onChange={(event) => setBasePriceEth(event.target.value)} placeholder="Base price ETH" />
              <input className="glass-input" value={slopeEth} onChange={(event) => setSlopeEth(event.target.value)} placeholder="Slope ETH" />
              <input className="glass-input" value={capitalReceiver} onChange={(event) => setCapitalReceiver(event.target.value)} placeholder="Capital receiver optional" />
            </div>
            <button type="button" onClick={handleConfigureTerms} disabled={loading || !canConfigureTerms} className="glass-button w-full">
              Configure Terms
            </button>
          </div>

          <div className="p-4 rounded-2xl border border-slate-800 bg-slate-900/40 space-y-3">
            <h3 className="font-semibold text-white">2. Investor Funds Production</h3>
            <PermissionHintV5
              label="Any wallet"
              description="Any investor can fund the product before redemption opens, if the product status still allows investment."
            />
            <input className="glass-input" value={investEth} onChange={(event) => setInvestEth(event.target.value)} placeholder="Investment amount ETH" />
            <button type="button" onClick={handleInvest} disabled={loading} className="glass-button w-full">
              Invest In Product
            </button>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="p-4 rounded-2xl border border-slate-800 bg-slate-900/40 space-y-3">
              <h3 className="font-semibold text-white">3. Withdraw Capital</h3>
              <PermissionHintV5
                label="Manufacturer / Admin / Capital Receiver"
                description="Withdraws operating capital raised from investors for production or settlement use."
              />
              <input className="glass-input" value={withdrawEth} onChange={(event) => setWithdrawEth(event.target.value)} placeholder="Withdraw amount ETH" />
              <button type="button" onClick={handleWithdrawCapital} disabled={loading || !canWithdrawCapital} className="glass-button-muted w-full">
                Withdraw
              </button>
            </div>

            <div className="p-4 rounded-2xl border border-slate-800 bg-slate-900/40 space-y-3">
              <h3 className="font-semibold text-white">4. Deposit Return Pool</h3>
              <PermissionHintV5
                label="Any wallet"
                description="Anyone can add funds to the return pool. In the demo, this is normally the manufacturer after sale or recycling."
              />
              <input className="glass-input" value={returnEth} onChange={(event) => setReturnEth(event.target.value)} placeholder="Return pool ETH" />
              <button type="button" onClick={handleDepositReturn} disabled={loading} className="glass-button-muted w-full">
                Deposit Return
              </button>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="p-4 rounded-2xl border border-slate-800 bg-slate-900/40 space-y-3">
              <h3 className="font-semibold text-white">5. Open Redemption</h3>
              <PermissionHintV5
                label="Manufacturer / Admin"
                description="Confirms that the product has reached a settlement-ready lifecycle state before investors redeem."
              />
              <p className={`text-xs ${product && !isPostDeliveryStatusV5(product.status) ? "text-amber-300" : "text-slate-400"}`}>
                The product must be in a post-delivery status such as Sold, Repaired, Recalled, Recycled, or Retired. Current status: {loadedProductStatusLabel}.
              </p>
              <button type="button" onClick={handleOpenRedemption} disabled={loading || !canOpenRedemption} className="glass-button-muted w-full">
                Open Redemption
              </button>
            </div>

            <div className="p-4 rounded-2xl border border-slate-800 bg-slate-900/40 space-y-3">
              <h3 className="font-semibold text-white">6. Redeem Units</h3>
              <PermissionHintV5
                label="Investor with units"
                description="Burns the investor's own units and withdraws their proportional share from the return pool."
              />
              <input
                className="glass-input"
                inputMode="numeric"
                pattern="[0-9]*"
                value={redeemUnits}
                onChange={(event) => setRedeemUnits(event.target.value)}
                placeholder="Whole investment units, e.g. 47"
              />
              <p className="text-xs text-slate-400">Enter integer units, not an ETH amount. You can also use the button above to autofill all units held by the current wallet.</p>
              <button type="button" onClick={handleRedeem} disabled={loading || !redeemUnits} className="glass-button-muted w-full">
                Redeem Investment
              </button>
            </div>
          </div>
        </section>
      </div>

      {feedback ? (
        <div className="p-4 bg-slate-950/50 border border-slate-800 rounded-xl flex items-start gap-3">
          <AlertCircle className="text-cyan-300 shrink-0 mt-0.5" size={18} />
          <p className="text-slate-200 text-sm">{feedback}</p>
        </div>
      ) : null}
    </div>
  );
}
