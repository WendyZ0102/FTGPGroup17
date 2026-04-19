import { Router } from "express";

/*
 * V4 health check routes.
 * Notes:
 * - The frontend can use these routes to determine whether the backend started successfully.
 * - The admin console also uses them to display the current backend and indexer health.
 */

export function createHealthRouterV4({ config, indexer }) {
  const router = Router();

  router.get("/v4/health", (_req, res) => {
    res.json({
      ok: true,
      service: "offchain-v4",
      publicBaseUrl: config.publicBaseUrl,
      indexer: indexer.getStatusV4()
    });
  });

  return router;
}
