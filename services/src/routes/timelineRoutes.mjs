import { Router } from "express";
import { normalizeProductIdV4 } from "../core/hashCore.mjs";

/*
 * V4 timeline routes.
 * Notes:
 * - These routes return the aggregated timeline from the off-chain database.
 * - For the frontend, this is a more stable read path than scanning the chain directly.
 */

export function createTimelineRouterV4({ database }) {
  const router = Router();

  router.get("/v4/products/:productId/timeline", async (req, res, next) => {
    try {
      const productIdRaw = req.params.productId;
      const productIdNormalized = normalizeProductIdV4(productIdRaw);
      const timeline = await database.getTimelineByProductIdV4(productIdNormalized);
      res.json(timeline);
    } catch (error) {
      next(error);
    }
  });

  return router;
}
