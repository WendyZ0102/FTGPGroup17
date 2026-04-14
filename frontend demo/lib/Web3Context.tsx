"use client";

import React, { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { BrowserProvider, Contract, Signer } from "ethers";
import { PRODUCT_PASSPORT_ABI } from "./contractABI";

interface Web3State {
  provider: BrowserProvider | null;
  signer: Signer | null;
  address: string | null;
  contract: Contract | null;
  contractAddress: string;
  setContractAddress: (address: string) => void;
  connectWallet: () => Promise<void>;
  disconnectWallet: () => void;
}

const Web3Context = createContext<Web3State | null>(null);

export const Web3Provider = ({ children }: { children: ReactNode }) => {
  const [provider, setProvider] = useState<BrowserProvider | null>(null);
  const [signer, setSigner] = useState<Signer | null>(null);
  const [address, setAddress] = useState<string | null>(null);
  const [contract, setContract] = useState<Contract | null>(null);
  const [contractAddress, setContractAddress] = useState<string>("");

  useEffect(() => {
    if (window.ethereum) {
      const _provider = new BrowserProvider(window.ethereum as any);
      setProvider(_provider);


      window.ethereum.on("accountsChanged", (accounts: string[]) => {
        if (accounts.length > 0) {
          connectWallet();
        } else {
          disconnectWallet();
        }
      });
    }
  }, []);

  useEffect(() => {
    if (provider && contractAddress) {
      try {
        const _contract = new Contract(contractAddress, PRODUCT_PASSPORT_ABI, signer || provider);
        setContract(_contract);
      } catch (err) {
        console.error("Failed to initialize contract", err);
      }
    } else {
      setContract(null);
    }
  }, [provider, signer, contractAddress]);

  const connectWallet = async () => {
    if (provider) {
      try {
        await provider.send("eth_requestAccounts", []);
        const _signer = await provider.getSigner();
        const _address = await _signer.getAddress();
        setSigner(_signer);
        setAddress(_address);
      } catch (err) {
        console.error("Wallet connection failed", err);
      }
    } else {
      console.warn("No ethereum object found");
    }
  };

  const disconnectWallet = () => {
    setSigner(null);
    setAddress(null);
  };

  return (
    <Web3Context.Provider
      value={{
        provider,
        signer,
        address,
        contract,
        contractAddress,
        setContractAddress,
        connectWallet,
        disconnectWallet,
      }}
    >
      {children}
    </Web3Context.Provider>
  );
};

export const useWeb3 = () => {
  const context = useContext(Web3Context);
  if (!context) throw new Error("useWeb3 must be used within Web3Provider");
  return context;
};
