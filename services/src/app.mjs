import cors from "cors";
import express from "express";
import { createAdminRouterV4 } from "./routes/adminRoutes.mjs";
import { createEvidenceRouterV4 } from "./routes/evidenceRoutes.mjs";
import { createHealthRouterV4 } from "./routes/healthRoutes.mjs";
import { createPrepareRouterV4 } from "./routes/prepareRoutes.mjs";
import { createTimelineRouterV4 } from "./routes/timelineRoutes.mjs";

/*
 * Express application assembly entry.
 * Notes:
 * - All middleware and business routes are mounted from here in one place.
 * - The server file is only responsible for starting and stopping, which keeps the application-layer responsibilities clean.
 */

export function isAdminRequestAuthorizedV4({
  adminApiKey,
  authorizationHeader,
  adminKeyHeader
}) {
  if (!adminApiKey) return true;

  const authHeader = String(authorizationHeader || "").trim();
  const bearerPrefix = "Bearer ";
  const bearerValue = authHeader.startsWith(bearerPrefix) ? authHeader.slice(bearerPrefix.length).trim() : "";
  const headerValue = String(adminKeyHeader || "").trim();
  const suppliedKey = bearerValue || headerValue;
  return suppliedKey.length > 0 && suppliedKey === adminApiKey;
}

function escapeRegexV4(input) {
  return String(input).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function isRequestOriginAllowedV4(origin, allowedOrigins = []) {
  if (!origin) return true;

  return allowedOrigins.some((allowedOrigin) => {
    const normalizedAllowedOrigin = String(allowedOrigin || "").trim();
    if (!normalizedAllowedOrigin) return false;
    if (normalizedAllowedOrigin === origin) return true;
    if (!normalizedAllowedOrigin.includes("*")) return false;

    const originPattern = `^${normalizedAllowedOrigin.split("*").map(escapeRegexV4).join(".*")}$`;
    return new RegExp(originPattern).test(origin);
  });
}

export function createAppV4({ config, database, storage, evidenceSigner, indexer }) {
  const app = express();

  function requireAdminV4(req, res, next) {
    if (!isAdminRequestAuthorizedV4({
      adminApiKey: config.adminApiKey,
      authorizationHeader: req.get("authorization"),
      adminKeyHeader: req.get("x-admin-key")
    })) {
      res.status(401).json({ message: "Unauthorized admin request." });
      return;
    }
    next();
  }

  app.use(
    cors({
      origin(origin, callback) {
        if (isRequestOriginAllowedV4(origin, config.allowedOrigins)) {
          callback(null, true);
          return;
        }
        callback(new Error(`This origin is not allowed: ${origin}`));
      }
    })
  );

  app.use(express.json({ limit: "2mb" }));

  app.use("/v4/admin", requireAdminV4);

  app.use(createHealthRouterV4({ config, indexer }));
  app.use(createPrepareRouterV4({ config, storage, database, requireAdminV4 }));
  app.use(createEvidenceRouterV4({ storage, database, evidenceSigner, requireAdminV4 }));
  app.use(createTimelineRouterV4({ config, database }));
  app.use(createAdminRouterV4({ config, database, indexer, evidenceSigner }));

  app.use((error, _req, res, _next) => {
    const message = error instanceof Error ? error.message : String(error);
    const statusCode =
      (typeof error?.statusCode === "number" && error.statusCode) ||
      (typeof error?.status === "number" && error.status) ||
      (error?.name === "ZodError" ? 400 : 500);
    res.status(statusCode).json({ message });
  });

  return app;
}
