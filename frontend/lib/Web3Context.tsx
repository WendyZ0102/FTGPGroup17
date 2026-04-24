"use client";

import React, { ReactNode, createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { BrowserProvider, Contract, JsonRpcSigner } from "ethers";
import { PRODUCT_PASSPORT_ABI_V4 } from "./contractABI";
import { getRoleProfileV4, RoleProfileV4 } from "./contractService";
import { EMPTY_ROLE_PROFILE_V4 } from "./roleMatrix";
import {
  getDefaultCoreContractAddressV4,
  getDefaultEscrowContractAddressV4,
  getDefaultInvestmentContractAddressV4
} from "./runtimeConfig";
import {
  WalletProviderOptionV4,
  attachWalletListenersV4,
  createBrowserProviderV4,
  discoverWalletProvidersV4,
  getChainIdHexV4,
  requestAccountsV4,
  SEPOLIA_CHAIN_ID_HEX_V4,
  switchToSepoliaV4
} from "./walletService";

/*
 * V4 Web3 global context.
 * Notes:
 * - Compared with V3, this adds multi-wallet discovery, wallet selection, and caching of the current role profile.
 * - The page layer only needs to consume the context instead of repeating wallet discovery and role lookup logic.
 */

const STORAGE_KEY_CORE_CONTRACT_ADDRESS_V4 = "dpp_v4_core_contract_address";
const STORAGE_KEY_ESCROW_CONTRACT_ADDRESS_V4 = "dpp_v4_escrow_contract_address";
const STORAGE_KEY_INVESTMENT_CONTRACT_ADDRESS_V4 = "dpp_v4_investment_contract_address";
const STORAGE_KEY_SELECTED_WALLET_ID_V4 = "dpp_v4_selected_wallet_id";

interface Web3StateV4 {
  walletOptions: WalletProviderOptionV4[];
  selectedWalletId: string | null;
  selectedWalletLabel: string | null;
  provider: BrowserProvider | null;
  signer: JsonRpcSigner | null;
  address: string | null;
  chainIdHex: string | null;
  contractAddress: string;
  coreContractAddress: string;
  escrowContractAddress: string;
  investmentContractAddress: string;
  contract: Contract | null;
  isSepolia: boolean;
  currentRoleProfile: RoleProfileV4;
  refreshWalletOptions: () => Promise<void>;
  setSelectedWalletId: (walletId: string) => void;
  setContractAddress: (address: string) => void;
  setCoreContractAddress: (address: string) => void;
  setEscrowContractAddress: (address: string) => void;
  setInvestmentContractAddress: (address: string) => void;
  connectWallet: () => Promise<void>;
  ensureSepolia: () => Promise<void>;
  disconnectWallet: () => void;
}

const Web3Context = createContext<Web3StateV4 | null>(null);

export function Web3ProviderV4({ children }: { children: ReactNode }) {
  const [walletOptions, setWalletOptions] = useState<WalletProviderOptionV4[]>([]);
  const [selectedWalletId, setSelectedWalletIdState] = useState<string | null>(null);
  const [provider, setProvider] = useState<BrowserProvider | null>(null);
  const [signer, setSigner] = useState<JsonRpcSigner | null>(null);
  const [address, setAddress] = useState<string | null>(null);
  const [chainIdHex, setChainIdHex] = useState<string | null>(null);
  const [coreContractAddress, setCoreContractAddressState] = useState<string>("");
  const [escrowContractAddress, setEscrowContractAddressState] = useState<string>("");
  const [investmentContractAddress, setInvestmentContractAddressState] = useState<string>("");
  const [currentRoleProfile, setCurrentRoleProfile] = useState<RoleProfileV4>(EMPTY_ROLE_PROFILE_V4);

  const selectedWalletOption = useMemo(() => {
    if (walletOptions.length === 0) return null;
    return walletOptions.find((wallet) => wallet.id === selectedWalletId) || walletOptions[0];
  }, [walletOptions, selectedWalletId]);

  const refreshWalletOptions = useCallback(async () => {
    const discoveredWallets = await discoverWalletProvidersV4();
    setWalletOptions(discoveredWallets);

    if (discoveredWallets.length === 0) {
      setSelectedWalletIdState(null);
      return;
    }

    setSelectedWalletIdState((currentWalletId) => {
      const persistedWalletId = typeof window !== "undefined"
        ? window.localStorage.getItem(STORAGE_KEY_SELECTED_WALLET_ID_V4)
        : null;
      const targetWalletId = currentWalletId || persistedWalletId;
      const exists = discoveredWallets.some((wallet) => wallet.id === targetWalletId);
      return exists ? targetWalletId : discoveredWallets[0].id;
    });
  }, []);

  useEffect(() => {
    void refreshWalletOptions();
  }, [refreshWalletOptions]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const cachedCoreContractAddress = window.localStorage.getItem(STORAGE_KEY_CORE_CONTRACT_ADDRESS_V4) || getDefaultCoreContractAddressV4();
    const cachedEscrowContractAddress = window.localStorage.getItem(STORAGE_KEY_ESCROW_CONTRACT_ADDRESS_V4) || getDefaultEscrowContractAddressV4();
    const cachedInvestmentContractAddress = window.localStorage.getItem(STORAGE_KEY_INVESTMENT_CONTRACT_ADDRESS_V4) || getDefaultInvestmentContractAddressV4();
    const cachedWalletId = window.localStorage.getItem(STORAGE_KEY_SELECTED_WALLET_ID_V4);
    setCoreContractAddressState(cachedCoreContractAddress);
    setEscrowContractAddressState(cachedEscrowContractAddress);
    setInvestmentContractAddressState(cachedInvestmentContractAddress);
    if (cachedWalletId) {
      setSelectedWalletIdState(cachedWalletId);
    }
  }, []);

  useEffect(() => {
    if (!selectedWalletOption) return;

    let cleanup: (() => void) | null = null;
    let active = true;

    void getChainIdHexV4(selectedWalletOption.provider)
      .then((value) => {
        if (active) setChainIdHex(value);
      })
      .catch(() => undefined);

    cleanup = attachWalletListenersV4(selectedWalletOption.provider, {
      onAccountsChanged: async (accounts) => {
        if (accounts.length === 0) {
          setProvider(null);
          setSigner(null);
          setAddress(null);
          setCurrentRoleProfile(EMPTY_ROLE_PROFILE_V4);
          return;
        }
        await connectWallet();
      },
      onChainChanged: async (newChainId) => {
        if (active) setChainIdHex(newChainId);
      },
      onConnect: async () => {
        if (!active) return;
        try {
          setChainIdHex(await getChainIdHexV4(selectedWalletOption.provider));
        } catch {
          // If the wallet has just reconnected and the chain ID is not available yet, stay silent to avoid interrupting the user.
        }
      },
      onDisconnect: () => {
        if (!active) return;
        // When the provider disconnects intentionally, clear the current session state so stale account information is not shown.
        setProvider(null);
        setSigner(null);
        setAddress(null);
        setChainIdHex(null);
        setCurrentRoleProfile(EMPTY_ROLE_PROFILE_V4);
      }
    });

    return () => {
      active = false;
      cleanup?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedWalletOption?.id]);

  useEffect(() => {
    let active = true;

    async function loadRoleProfileV4() {
      if (!provider || !address || !coreContractAddress) {
        if (active) setCurrentRoleProfile(EMPTY_ROLE_PROFILE_V4);
        return;
      }

      try {
        const roleProfile = await getRoleProfileV4(provider, coreContractAddress, address);
        if (active) setCurrentRoleProfile(roleProfile);
      } catch {
        if (active) setCurrentRoleProfile(EMPTY_ROLE_PROFILE_V4);
      }
    }

    void loadRoleProfileV4();
    return () => {
      active = false;
    };
  }, [provider, address, coreContractAddress]);

  const setSelectedWalletId = (walletId: string) => {
    setSelectedWalletIdState(walletId);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(STORAGE_KEY_SELECTED_WALLET_ID_V4, walletId);
    }
  };

  const setCoreContractAddress = (value: string) => {
    setCoreContractAddressState(value);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(STORAGE_KEY_CORE_CONTRACT_ADDRESS_V4, value);
    }
  };

  const setEscrowContractAddress = (value: string) => {
    setEscrowContractAddressState(value);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(STORAGE_KEY_ESCROW_CONTRACT_ADDRESS_V4, value);
    }
  };

  const setInvestmentContractAddress = (value: string) => {
    setInvestmentContractAddressState(value);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(STORAGE_KEY_INVESTMENT_CONTRACT_ADDRESS_V4, value);
    }
  };

  const setContractAddress = (value: string) => {
    setCoreContractAddress(value);
  };

  const connectWallet = useCallback(async () => {
    if (!selectedWalletOption) {
      throw new Error("No wallet is available. Please install or enable a wallet extension first.");
    }

    await requestAccountsV4(selectedWalletOption.provider);
    const nextProvider = createBrowserProviderV4(selectedWalletOption.provider);
    const nextSigner = await nextProvider.getSigner();
    const nextAddress = await nextSigner.getAddress();
    const nextChainIdHex = await getChainIdHexV4(selectedWalletOption.provider);

    setProvider(nextProvider);
    setSigner(nextSigner);
    setAddress(nextAddress);
    setChainIdHex(nextChainIdHex);
  }, [selectedWalletOption]);

  const ensureSepolia = useCallback(async () => {
    if (!selectedWalletOption) {
      throw new Error("No wallet is available, so the network cannot be switched.");
    }

    await switchToSepoliaV4(selectedWalletOption.provider);
    setChainIdHex(await getChainIdHexV4(selectedWalletOption.provider));
  }, [selectedWalletOption]);

  const disconnectWallet = () => {
    setProvider(null);
    setSigner(null);
    setAddress(null);
    setCurrentRoleProfile(EMPTY_ROLE_PROFILE_V4);
  };

  const contract = useMemo(() => {
    if (!provider || !coreContractAddress) return null;
    return new Contract(coreContractAddress, PRODUCT_PASSPORT_ABI_V4, signer ?? provider);
  }, [provider, signer, coreContractAddress]);

  const selectedWalletLabel = selectedWalletOption?.name || null;
  const isSepolia = chainIdHex?.toLowerCase() === SEPOLIA_CHAIN_ID_HEX_V4;

  return (
    <Web3Context.Provider
      value={{
        walletOptions,
        selectedWalletId,
        selectedWalletLabel,
        provider,
        signer,
        address,
        chainIdHex,
        contractAddress: coreContractAddress,
        coreContractAddress,
        escrowContractAddress,
        investmentContractAddress,
        contract,
        isSepolia,
        currentRoleProfile,
        refreshWalletOptions,
        setSelectedWalletId,
        setContractAddress,
        setCoreContractAddress,
        setEscrowContractAddress,
        setInvestmentContractAddress,
        connectWallet,
        ensureSepolia,
        disconnectWallet
      }}
    >
      {children}
    </Web3Context.Provider>
  );
}

export function useWeb3V4(): Web3StateV4 {
  const context = useContext(Web3Context);
  if (!context) {
    throw new Error("`useWeb3V4` must be used within `Web3ProviderV4`.");
  }
  return context;
}
