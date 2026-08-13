import { Router } from "express";
import { eq, count, and, gte, sql } from "drizzle-orm";
import { db } from "../db/index.js";
import {
  drivers,
  credentials,
  fleets,
  fleetDrivers,
  verificationLogs,
  tripRecords,
} from "../db/schema.js";
import { param } from "../lib/params.js";

export const analyticsRoutes = Router();

// GET /api/analytics/overview — protocol-wide stats
analyticsRoutes.get("/overview", async (_req, res) => {
  const [
    totalDrivers,
    verifiedDrivers,
    activeCredentials,
    totalFleets,
    totalVerifications,
    totalTrips,
  ] = await Promise.all([
    db.select({ total: count() }).from(drivers),
    db
      .select({ total: count() })
      .from(drivers)
      .where(eq(drivers.status, "verified")),
    db
      .select({ total: count() })
      .from(credentials)
      .where(eq(credentials.status, "active")),
    db.select({ total: count() }).from(fleets),
    db.select({ total: count() }).from(verificationLogs),
    db.select({ total: count() }).from(tripRecords),
  ]);

  res.json({
    drivers: {
      total: totalDrivers[0].total,
      verified: verifiedDrivers[0].total,
    },
    credentials: {
      active: activeCredentials[0].total,
    },
    fleets: totalFleets[0].total,
    verifications: totalVerifications[0].total,
    trips: totalTrips[0].total,
  });
});

// GET /api/analytics/fleet/:id — fleet-specific stats
analyticsRoutes.get("/fleet/:id", async (req, res) => {
  const fleetId = param(req, "id");

  // Verify fleet exists
  const [fleet] = await db
    .select()
    .from(fleets)
    .where(eq(fleets.id, fleetId))
    .limit(1);

  if (!fleet) {
    return res.status(404).json({ error: "Fleet not found" });
  }

  const [totalDriversInFleet, activeDriversInFleet] = await Promise.all([
    db
      .select({ total: count() })
      .from(fleetDrivers)
      .where(eq(fleetDrivers.fleetId, fleetId)),
    db
      .select({ total: count() })
      .from(fleetDrivers)
      .where(
        and(
          eq(fleetDrivers.fleetId, fleetId),
          eq(fleetDrivers.isActive, true)
        )
      ),
  ]);

  // Get driver IDs in this fleet
  const fleetDriverIds = await db
    .select({ driverId: fleetDrivers.driverId })
    .from(fleetDrivers)
    .where(
      and(eq(fleetDrivers.fleetId, fleetId), eq(fleetDrivers.isActive, true))
    );

  const driverIds = fleetDriverIds.map((d) => d.driverId);

  let credentialStats = { active: 0, expired: 0, revoked: 0 };
  let totalTrips = 0;

  if (driverIds.length > 0) {
    const [active, expired, revoked, trips] = await Promise.all([
      db
        .select({ total: count() })
        .from(credentials)
        .where(
          and(
            sql`${credentials.driverId} IN (${sql.join(driverIds.map((id) => sql`${id}`), sql`, `)})`,
            eq(credentials.status, "active")
          )
        ),
      db
        .select({ total: count() })
        .from(credentials)
        .where(
          and(
            sql`${credentials.driverId} IN (${sql.join(driverIds.map((id) => sql`${id}`), sql`, `)})`,
            eq(credentials.status, "expired")
          )
        ),
      db
        .select({ total: count() })
        .from(credentials)
        .where(
          and(
            sql`${credentials.driverId} IN (${sql.join(driverIds.map((id) => sql`${id}`), sql`, `)})`,
            eq(credentials.status, "revoked")
          )
        ),
      db
        .select({ total: count() })
        .from(tripRecords)
        .where(
          sql`${tripRecords.driverId} IN (${sql.join(driverIds.map((id) => sql`${id}`), sql`, `)})`
        ),
    ]);

    credentialStats = {
      active: active[0].total,
      expired: expired[0].total,
      revoked: revoked[0].total,
    };
    totalTrips = trips[0].total;
  }

  res.json({
    fleet: {
      id: fleet.id,
      name: fleet.name,
    },
    drivers: {
      total: totalDriversInFleet[0].total,
      active: activeDriversInFleet[0].total,
    },
    credentials: credentialStats,
    trips: totalTrips,
  });
});

// GET /api/analytics/verifications/recent — recent verification activity
analyticsRoutes.get("/verifications/recent", async (req, res) => {
  const limit = Math.min(50, Math.max(1, parseInt(req.query.limit as string, 10) || 10));

  const results = await db
    .select()
    .from(verificationLogs)
    .orderBy(verificationLogs.verifiedAt)
    .limit(limit);

  res.json(results);
});

// GET /api/analytics/credentials/by-type — credential breakdown by type
analyticsRoutes.get("/credentials/by-type", async (_req, res) => {
  const results = await db
    .select({
      type: credentials.credentialType,
      count: count(),
    })
    .from(credentials)
    .groupBy(credentials.credentialType);

  res.json(results);
});
