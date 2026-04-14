# Frontend Architecture & Script Guide

This document explains the architecture of the Digital Product Passport frontend, highlighting what each script does and how it fits into the overall structure of the Next.js application.

---

## Concept Overview

The frontend is built using **Next.js (App Router)** and follows a modular component-based architecture. State management for blockchain interactions is lifted to a global React Context to ensure all components can seamlessly interact with the smart contract and user's wallet without prop-drilling.

---

## Directory Structure & Scripts

### 1. `app/` (Next.js Application Core)
Handles routing, global layout, and global styling.

- **`app/layout.tsx`**
  - **Purpose:** The root HTML layout component wrapping all pages.
  - **Role:** Sets the HTML metadata, imports global CSS (Tailwind), and initializes the application's global providers. Crucially, it wraps the entire application instance within the `<Web3Provider>`, giving all nested components access to blockchain state.
  - **Includes:** The `Navbar` component, which therefore persists across any page navigations.

- **`app/page.tsx`**
  - **Purpose:** The main entry point (home page) of the application.
  - **Role:** Implements a tabbed interface (Lookup, Register, Manage) that conditionally renders the appropriate tool/component based on the user's intent.

- **`app/globals.css`**
  - **Purpose:** Global stylesheets.
  - **Role:** Initializes Tailwind CSS components/utilities and defines custom classes (like `.glass-panel`, `.glass-button`) used to give the app its premium aesthetics.

---

### 2. `lib/` (Utilities & Global State)
Contains configurations and shared integration scripts that map the blockchain to the frontend.

- **`lib/Web3Context.tsx`**
  - **Purpose:** Custom React Context Provider for Ethers.js integration.
  - **Role:** Arguably the most critical bridging script. It listens for the `window.ethereum` object (MetaMask) and maintains global state for the `provider`, active `signer`, wallet `address`, and instantiated smart `contract`. It also tracks the user-inputted `contractAddress` and exposes functions to easily connect/disconnect the wallet. 
  - **Usage:** Components call `const { contract, signer, address } = useWeb3()` to instantly interact with the blockchain.

- **`lib/contractABI.ts`**
  - **Purpose:** Blockchain Application Binary Interface.
  - **Role:** Contains the human-readable definitions of the functions available on the `ProductPassportRegistry` smart contract. The `Web3Context` uses this ABI array to successfully parse the smart contract data and format blockchain transactions correctly.

---

### 3. `components/` (Interface Modules)
Isolated, reusable React components split by domain logic.

- **`components/Navbar.tsx`**
  - **Purpose:** The top navigation header.
  - **Role:** Uses `Web3Context` to allow the user to connect their Wallet. It contains an input field where the user inputs the deployed contract address. This address updates the global state, instantiating the contract for all other components.

- **`components/ProductLookup.tsx`**
  - **Purpose:** Reads data from the blockchain.
  - **Role:** Provides a search bar allowing users (no wallet required) to query a product ID. It utilizes `contract.getProduct()` to read immutable state such as trace count, manufacturer origin, and verification checks. Formats the raw BigInt timestamps into readable dates.

- **`components/RegistrationForm.tsx`**
  - **Purpose:** Writes data to the blockchain (Initialization).
  - **Role:** Provides inputs for Product ID, a Metadata URI (e.g. IPFS link), and a data hash. It uses `ethers.id` and `ethers.isHexString` to ensure data inputted by the user is correctly hashed to `bytes32` formats before executing `contract.registerProduct()`.

- **`components/ActionPanel.tsx`**
  - **Purpose:** Writes data to the blockchain (Management & Lifecycle).
  - **Role:** A concentrated dashboard with mini-tabs for executing lifecycle changes. Allows a user to:
    - Update a product's lifecycle status using a dropdown (`updateProductStatus`).
    - Verify an audit by marking a check as pass/fail and uploading evidence (`verifyProduct`).
    - Append external logs and shipping manifests (`addTraceRecord`).
  - Implements a global transaction wrapper (`executeTx`) to handle loading states and intercept blockchain errors, keeping the UX fluid.

---

## Data Flow Summary

1. User visits site (`app/page.tsx`).
2. Global Layout (`app/layout.tsx`) initializes `Web3Provider` (`lib/Web3Context.tsx`).
3. User connects MetaMask in `components/Navbar.tsx` and sets a Contract Address.
4. `Web3Context` creates a `new Contract()` instance combining the Address, the `lib/contractABI.ts`, and the user's secure signature.
5. Child components (`RegistrationForm`, `ActionPanel`, `ProductLookup`) access the shared `contract` dependency to read/write directly to the Ethereum network.
