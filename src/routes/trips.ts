import { Router } from "express";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { db } from "../db/index.js";
import { tripRecords, drivers } from "../db/schema.js";
import { validate } from "../middleware/validate.js";
import { param } from "../lib/params.js";

export const tripRoutes = Router();

const recordTripSchema = z.object({
  driverId: z.string().uuid(),
  credentialId: z.string().uuid().optional(),
  origin: z.string().optional(),
  destination: z.string().optional(),
  distanceKm: z.number().int().positive().optional(),
  fareAmount: z.string().optional(),
  fareCurrency: z.string().default("USD"),
  completedAt: z.string().datetime().optional(),
  onChainHash: z.string().optional(),
});

const batchTripSchema = z.object({
  trips: z.array(recordTripSchema).min(1).max(50),
});

// POST /api/trips — record a single trip
tripRoutes.post(
  "/",
  validate(recordTripSchema),
  async (req, res) => {
    const data = req.body;

    // Verify driver exists
    const [driver] = await db
      .select()
      .from(drivers)
      .where(eq(drivers.id, data.driverId))
      .limit(1);

    if (!driver) {
      return res.status(404).json({ error: "Driver not found" });
    }

    const [trip] = await db
      .insert(tripRecords)
      .values({
        ...data,
        completedAt: data.completedAt ? new Date(data.completedAt) : new Date(),
      })
      .returning();

    res.status(201).json(trip);
  }
);

// POST /api/trips/batch — record multiple trips at once
tripRoutes.post(
  "/batch",
  validate(batchTripSchema),
  async (req, res) => {
    const { trips } = req.body;

    const inserted = await db
      .insert(tripRecords)
      .values(
        trips.map((t: { driverId: string; credentialId?: string; origin?: string; destination?: string; distanceKm?: number; fareAmount?: string; fareCurrency?: string; completedAt?: string; onChainHash?: string }) => ({
          ...t,
          completedAt: t.completedAt ? new Date(t.completedAt) : new Date(),
        }))
      )
      .returning();

    res.status(201).json({
      recorded: inserted.length,
      trips: inserted,
    });
  }
);

// GET /api/trips/driver/:driverId — get trip history for a driver
tripRoutes.get("/driver/:driverId", async (req, res) => {
  const results = await db
    .select()
    .from(tripRecords)
    .where(eq(tripRecords.driverId, param(req, "driverId")))
    .orderBy(tripRecords.completedAt);

  res.json(results);
});

// GET /api/trips/:id — get a single trip
tripRoutes.get("/:id", async (req, res) => {
  const [trip] = await db
    .select()
    .from(tripRecords)
    .where(eq(tripRecords.id, param(req, "id")))
    .limit(1);

  if (!trip) {
    return res.status(404).json({ error: "Trip not found" });
  }

  res.json(trip);
});
