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

export function createAppV4({ config, database, storage, evidenceSigner, indexer }) {
  const app = express();

  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || config.allowedOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(new Error(`This origin is not allowed: ${origin}`));
      }
    })
  );

  app.use(express.json({ limit: "2mb" }));

  app.use(createHealthRouterV4({ config, indexer }));
  app.use(createPrepareRouterV4({ storage, database }));
  app.use(createEvidenceRouterV4({ storage, database, evidenceSigner }));
  app.use(createTimelineRouterV4({ database }));
  app.use(createAdminRouterV4({ config, database, indexer, evidenceSigner }));

  app.use((error, _req, res, _next) => {
    const message = error instanceof Error ? error.message : String(error);
    res.status(400).json({ message });
  });

  return app;
}
