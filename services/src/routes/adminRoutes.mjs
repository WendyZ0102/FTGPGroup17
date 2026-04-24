import { Router } from "express";

/*
 * V4 admin console routes.
 * Notes:
 * - These provide the frontend admin page with backend health, indexer state, and object statistics.
 * - The endpoints are mainly used for system-operations-style visualization.
 */

export function createAdminRouterV4({ config, database, indexer, evidenceSigner }) {
  const router = Router();

  router.get("/v4/admin/indexer/status", (_req, res) => {
    res.json(indexer.getStatusV4());
  });

  router.get("/v4/admin/summary", async (_req, res, next) => {
    try {
      res.json({
        service: "offchain-v4",
        publicBaseUrl: config.publicBaseUrl,
        allowedOrigins: config.allowedOrigins,
        databaseDriver: config.databaseDriver,
        summary: await database.getServiceSummaryV4(),
        indexer: indexer.getStatusV4(),
        signer: {
          algorithm: "ed25519",
          publicKeyPem: evidenceSigner.getPublicKeyPemV4()
        }
      });
    } catch (error) {
      next(error);
    }
  });

  return router;
}
