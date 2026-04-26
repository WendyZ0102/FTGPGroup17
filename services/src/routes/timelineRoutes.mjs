import { Router } from "express";
import { normalizeProductIdV4 } from "../core/hashCore.mjs";

/*
 * V4 timeline routes.
 * Notes:
 * - These routes return the aggregated timeline from the off-chain database.
 * - For the frontend, this is a more stable read path than scanning the chain directly.
 */

function parsePositiveIntegerV4(rawValue) {
  if (rawValue == null || rawValue === "") return null;
  const parsed = Number(rawValue);
  return Number.isInteger(parsed) && parsed >= 0 ? parsed : null;
}

function parseContractAddressesV4(rawValue) {
  if (!rawValue) return [];
  return String(rawValue)
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
}

export function getConfiguredContractAddressesV4(config) {
  return [
    config.indexerCoreContractAddress,
    config.indexerEscrowContractAddress,
    config.indexerInvestmentContractAddress,
    config.indexerContractAddress
  ]
    .filter(Boolean)
    .map((item) => String(item).toLowerCase())
    .filter((item, index, source) => source.indexOf(item) === index);
}

export function buildTimelineQueryContextV4({ config, query }) {
  const configuredContractAddresses = getConfiguredContractAddressesV4(config);
  const requestedContractAddresses = parseContractAddressesV4(query.contractAddress);
  const chainId = parsePositiveIntegerV4(query.chainId);
  return {
    chainId,
    contractAddresses: requestedContractAddresses.length > 0
      ? requestedContractAddresses
      : configuredContractAddresses
  };
}

export function createTimelineRouterV4({ config, database }) {
  const router = Router();

  router.get("/v4/products/:productId/timeline", async (req, res, next) => {
    try {
      const productIdRaw = req.params.productId;
      const productIdNormalized = normalizeProductIdV4(productIdRaw);
      const timelineContext = buildTimelineQueryContextV4({ config, query: req.query });
      const timeline = await database.getTimelineByProductIdV4(productIdNormalized, timelineContext);
      res.json(timeline);
    } catch (error) {
      next(error);
    }
  });

  return router;
}
