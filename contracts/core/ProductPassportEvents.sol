// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/*
 * V3 event definitions.
 * Notes:
 * - Events are the core data source for the frontend timeline, off-chain indexers, and audit systems.
 * - V3 keeps the V1/V2 compatibility events so migration does not require rewriting everything after an ABI change.
 * - It also adds V3-specific events so the new frontend can present richer diff and evidence information.
 */
abstract contract ProductPassportEvents {
    // Product registration event, emitted when a digital product passport is created.
    event ProductRegistered(
        bytes32 indexed productId,
        address indexed manufacturer,
        string metadataURI,
        bytes32 metadataHash,
        uint64 timestamp
    );

    // Metadata update (V1-compatible): legacy listeners can continue to use it.
    event ProductMetadataUpdated(
        bytes32 indexed productId,
        address indexed operator,
        string metadataURI,
        bytes32 metadataHash,
        uint64 timestamp
    );

    // Metadata update (V3 diff auditing): explicitly provides old/new values for off-chain audit reports.
    event ProductMetadataUpdatedV3(
        bytes32 indexed productId,
        address indexed operator,
        string oldMetadataURI,
        string newMetadataURI,
        bytes32 oldMetadataHash,
        bytes32 newMetadataHash,
        uint64 timestamp
    );

    // Trace record appended: logistics, repair, retail, and similar activities can all map to this event.
    event TraceRecordAdded(
        bytes32 indexed productId,
        uint64 indexed index,
        address indexed operator,
        string recordURI,
        bytes32 recordHash,
        bytes32 prevTraceHash,
        bytes32 newTraceHash,
        uint64 timestamp
    );

    // Status update, used for frontend stage display and off-chain timeline reconstruction.
    event ProductStatusUpdated(
        bytes32 indexed productId,
        address indexed operator,
        uint8 prevStatus,
        uint8 newStatus,
        uint64 timestamp
    );

    // Verification result (V1-compatible): contains note and hash only.
    event ProductVerified(
        bytes32 indexed productId,
        address indexed auditor,
        bool passed,
        string note,
        bytes32 evidenceHash,
        uint64 timestamp
    );

    // Verification result with evidence URI, for the V3 frontend to display evidence links directly.
    event ProductVerifiedWithURI(
        bytes32 indexed productId,
        address indexed auditor,
        bool passed,
        string note,
        string evidenceURI,
        bytes32 evidenceHash,
        uint64 timestamp
    );
}
