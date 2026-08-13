import express from "express";
import cors from "cors";
import helmet from "helmet";
import { config } from "./lib/config.js";
import { rateLimit } from "./middleware/rateLimit.js";
import { requireAuth } from "./middleware/auth.js";
import { driverRoutes } from "./routes/drivers.js";
import { credentialRoutes } from "./routes/credentials.js";
import { fleetRoutes } from "./routes/fleets.js";
import { verificationRoutes } from "./routes/verification.js";
import { tripRoutes } from "./routes/trips.js";
import { partnerRoutes } from "./routes/partners.js";
import { analyticsRoutes } from "./routes/analytics.js";
import { webhookRoutes } from "./routes/webhooks.js";
import { searchRoutes } from "./routes/search.js";

const app = express();

app.use(helmet());
app.use(cors({ origin: config.corsOrigin }));
app.use(express.json());
app.use(rateLimit());

// Health check
app.get("/health", (_req, res) => {
  res.json({
    status: "ok",
    network: config.stellarNetwork,
    contract: config.contractId || "not configured",
    version: "0.1.0",
  });
});

// Public routes
app.use("/api/verify", verificationRoutes);
app.use("/api/drivers", driverRoutes);

// Protected routes (require API key)
app.use("/api/credentials", requireAuth("credentials"), credentialRoutes);
app.use("/api/fleets", requireAuth("fleets"), fleetRoutes);
app.use("/api/trips", requireAuth("trips"), tripRoutes);
app.use("/api/partners", requireAuth("partners"), partnerRoutes);
app.use("/api/analytics", requireAuth("analytics"), analyticsRoutes);
app.use("/api/webhooks", requireAuth("webhooks"), webhookRoutes);
app.use("/api/search", searchRoutes);

// 404
app.use((_req, res) => {
  res.status(404).json({ error: "Not found" });
});

// Error handler
app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error(err);
  res.status(500).json({ error: "Internal server error" });
});

app.listen(config.port, () => {
  console.log(`Chauffeur Labs API running on port ${config.port} [${config.stellarNetwork}]`);
});
