// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/*
 * V3 type definitions.
 * Notes:
 * - The enum and struct definitions are extracted into a separate file to keep the main contract shorter.
 * - This makes it easier to reuse the same definitions in frontend ABI generation, off-chain indexers, and test scripts.
 * - It also gives the team a single place to review the core on-chain data model when discussing which fields should be stored.
 */
library ProductPassportTypes {
    // Product lifecycle status, kept compatible with the V1/V2 encoding to reduce migration cost.
    // Once the numeric encoding is consumed by the frontend and off-chain systems, the order should not be changed lightly.
    enum ProductStatus {
        Unknown,     // 0 unknown / not set
        Registered,  // 1 registered
        InMarket,    // 2 on sale / listed
        Sold,        // 3 sold
        Repaired,    // 4 repaired / refurbished
        Recalled,    // 5 recalled
        Recycled,    // 6 recycled
        Retired      // 7 retired / end of lifecycle
    }

    // The minimal trusted product data stored on chain.
    // Principles:
    // - Keep only fields that must be trusted, must be verifiable, and should stay as small as possible.
    // - Store large JSON payloads and raw files in IPFS, object storage, or a database.
    struct Product {
        bool exists;               // Whether the product exists
        address manufacturer;      // Manufacturer that first registered the product

        string metadataURI;        // Product passport metadata URI (off-chain)
        bytes32 metadataHash;      // Metadata hash commitment (on chain)

        uint8 status;              // Current status code (maps to ProductStatus)
        uint64 createdAt;          // Creation timestamp
        uint64 updatedAt;          // Last update timestamp

        uint64 traceCount;         // Number of trace records
        bytes32 lastTraceHash;     // Head hash of the trace chain

        bool verified;             // Whether the latest verification passed
        address auditor;           // Latest auditor
        uint64 verifiedAt;         // Latest verification timestamp
        string verificationNote;   // Verification note
        string verificationURI;    // Verification evidence URI (V2+)
        bytes32 verificationHash;  // Verification evidence hash
    }
}
