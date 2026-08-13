import { Router } from "express";
import { z } from "zod";
import { eq, and, count } from "drizzle-orm";
import { db } from "../db/index.js";
import { fleets, fleetDrivers, drivers } from "../db/schema.js";
import { validate } from "../middleware/validate.js";
import { param } from "../lib/params.js";
import { getPagination, paginatedResponse } from "../lib/pagination.js";

export const fleetRoutes = Router();

const createFleetSchema = z.object({
  name: z.string().min(1, "Fleet name is required"),
  ownerWallet: z.string().min(1, "Owner wallet is required"),
  contactEmail: z.string().email().optional(),
});

const addDriverSchema = z.object({
  driverId: z.string().uuid(),
});

// POST /api/fleets — create a fleet
fleetRoutes.post(
  "/",
  validate(createFleetSchema),
  async (req, res) => {
    const data = req.body;
    const [fleet] = await db
      .insert(fleets)
      .values(data)
      .returning();

    res.status(201).json(fleet);
  }
);

// GET /api/fleets/:id — get fleet by ID
fleetRoutes.get("/:id", async (req, res) => {
  const [fleet] = await db
    .select()
    .from(fleets)
    .where(eq(fleets.id, param(req, "id")))
    .limit(1);

  if (!fleet) {
    return res.status(404).json({ error: "Fleet not found" });
  }

  res.json(fleet);
});

// GET /api/fleets/:id/drivers — list drivers in a fleet
fleetRoutes.get("/:id/drivers", async (req, res) => {
  const results = await db
    .select({
      id: drivers.id,
      walletAddress: drivers.walletAddress,
      fullName: drivers.fullName,
      status: drivers.status,
      joinedAt: fleetDrivers.joinedAt,
      isActive: fleetDrivers.isActive,
    })
    .from(fleetDrivers)
    .innerJoin(drivers, eq(fleetDrivers.driverId, drivers.id))
    .where(eq(fleetDrivers.fleetId, param(req, "id")));

  res.json(results);
});

// POST /api/fleets/:id/drivers — add a driver to a fleet
fleetRoutes.post(
  "/:id/drivers",
  validate(addDriverSchema),
  async (req, res) => {
    const fleetId = param(req, "id");
    const { driverId } = req.body;

    // Verify fleet exists
    const [fleet] = await db
      .select()
      .from(fleets)
      .where(eq(fleets.id, fleetId))
      .limit(1);

    if (!fleet) {
      return res.status(404).json({ error: "Fleet not found" });
    }

    // Verify driver exists
    const [driver] = await db
      .select()
      .from(drivers)
      .where(eq(drivers.id, driverId))
      .limit(1);

    if (!driver) {
      return res.status(404).json({ error: "Driver not found" });
    }

    // Check if already in fleet
    const [existing] = await db
      .select()
      .from(fleetDrivers)
      .where(
        and(
          eq(fleetDrivers.fleetId, fleetId),
          eq(fleetDrivers.driverId, driverId)
        )
      )
      .limit(1);

    if (existing) {
      if (existing.isActive) {
        return res.status(409).json({ error: "Driver already in fleet" });
      }
      // Reactivate
      const [updated] = await db
        .update(fleetDrivers)
        .set({ isActive: true })
        .where(eq(fleetDrivers.id, existing.id))
        .returning();
      return res.json(updated);
    }

    const [fleetDriver] = await db
      .insert(fleetDrivers)
      .values({ fleetId, driverId })
      .returning();

    res.status(201).json(fleetDriver);
  }
);

// DELETE /api/fleets/:fleetId/drivers/:driverId — remove driver from fleet
fleetRoutes.delete("/:fleetId/drivers/:driverId", async (req, res) => {
  const [updated] = await db
    .update(fleetDrivers)
    .set({ isActive: false })
    .where(
      and(
        eq(fleetDrivers.fleetId, param(req, "fleetId")),
        eq(fleetDrivers.driverId, param(req, "driverId"))
      )
    )
    .returning();

  if (!updated) {
    return res.status(404).json({ error: "Fleet driver link not found" });
  }

  res.json({ message: "Driver removed from fleet" });
});

// GET /api/fleets — list all fleets
fleetRoutes.get("/", async (req, res) => {
  const pagination = getPagination(req);

  const [data, totalResult] = await Promise.all([
    db
      .select()
      .from(fleets)
      .limit(pagination.limit)
      .offset(pagination.offset),
    db.select({ total: count() }).from(fleets),
  ]);

  res.json(paginatedResponse(data, totalResult[0].total, pagination));
});
