import { Router } from "express";
import { eq, or, ilike, and } from "drizzle-orm";
import { db } from "../db/index.js";
import { drivers, credentials, fleets } from "../db/schema.js";

export const searchRoutes = Router();

// GET /api/search?q=<query>&type=<driver|credential|fleet|all>
searchRoutes.get("/", async (req, res) => {
  const query = req.query.q as string;
  const type = (req.query.type as string) || "all";

  if (!query || query.length < 2) {
    return res.status(400).json({
      error: "Search query must be at least 2 characters",
    });
  }

  const pattern = `%${query}%`;
  const limit = 20;

  const results: {
    drivers: unknown[];
    credentials: unknown[];
    fleets: unknown[];
  } = { drivers: [], credentials: [], fleets: [] };

  if (type === "all" || type === "drivers") {
    results.drivers = await db
      .select()
      .from(drivers)
      .where(
        or(
          ilike(drivers.fullName, pattern),
          ilike(drivers.walletAddress, pattern),
          ilike(drivers.email, pattern),
          ilike(drivers.licenseNumber, pattern)
        )
      )
      .limit(limit);
  }

  if (type === "all" || type === "credentials") {
    results.credentials = await db
      .select()
      .from(credentials)
      .where(
        or(
          ilike(credentials.sbtTokenHash, pattern),
          ilike(credentials.metadataHash, pattern)
        )
      )
      .limit(limit);
  }

  if (type === "all" || type === "fleets") {
    results.fleets = await db
      .select()
      .from(fleets)
      .where(
        or(
          ilike(fleets.name, pattern),
          ilike(fleets.ownerWallet, pattern),
          ilike(fleets.contactEmail, pattern)
        )
      )
      .limit(limit);
  }

  const totalResults =
    results.drivers.length +
    results.credentials.length +
    results.fleets.length;

  res.json({
    query,
    totalResults,
    ...results,
  });
});
