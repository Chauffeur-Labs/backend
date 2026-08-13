import { Router } from "express";
import { z } from "zod";
import { eq, count } from "drizzle-orm";
import { db } from "../db/index.js";
import { drivers } from "../db/schema.js";
import { validate } from "../middleware/validate.js";
import { param } from "../lib/params.js";
import { getPagination, paginatedResponse } from "../lib/pagination.js";

export const driverRoutes = Router();

const createDriverSchema = z.object({
  walletAddress: z.string().min(1, "Wallet address is required"),
  fullName: z.string().min(1, "Full name is required"),
  email: z.string().email().optional(),
  phone: z.string().optional(),
  licenseNumber: z.string().optional(),
  licenseState: z.string().optional(),
  licenseExpiry: z.string().datetime().optional(),
});

const updateDriverSchema = createDriverSchema.partial();

// POST /api/drivers — register a new driver
driverRoutes.post(
  "/",
  validate(createDriverSchema),
  async (req, res) => {
    try {
      const data = req.body;
      const [driver] = await db
        .insert(drivers)
        .values({
          walletAddress: data.walletAddress,
          fullName: data.fullName,
          email: data.email,
          phone: data.phone,
          licenseNumber: data.licenseNumber,
          licenseState: data.licenseState,
          licenseExpiry: data.licenseExpiry
            ? new Date(data.licenseExpiry)
            : undefined,
        })
        .returning();

      res.status(201).json(driver);
    } catch (err: unknown) {
      if (err instanceof Error && err.message.includes("unique")) {
        return res.status(409).json({ error: "Wallet address already registered" });
      }
      throw err;
    }
  }
);

// GET /api/drivers/:id — get driver by ID
driverRoutes.get("/:id", async (req, res) => {
  const [driver] = await db
    .select()
    .from(drivers)
    .where(eq(drivers.id, param(req, "id")))
    .limit(1);

  if (!driver) {
    return res.status(404).json({ error: "Driver not found" });
  }

  res.json(driver);
});

// GET /api/drivers/wallet/:address — get driver by wallet address
driverRoutes.get("/wallet/:address", async (req, res) => {
  const [driver] = await db
    .select()
    .from(drivers)
    .where(eq(drivers.walletAddress, param(req, "address")))
    .limit(1);

  if (!driver) {
    return res.status(404).json({ error: "Driver not found" });
  }

  res.json(driver);
});

// PATCH /api/drivers/:id — update driver profile
driverRoutes.patch(
  "/:id",
  validate(updateDriverSchema),
  async (req, res) => {
    const data = req.body;
    const [driver] = await db
      .update(drivers)
      .set({
        ...data,
        licenseExpiry: data.licenseExpiry
          ? new Date(data.licenseExpiry)
          : undefined,
        updatedAt: new Date(),
      })
      .where(eq(drivers.id, param(req, "id")))
      .returning();

    if (!driver) {
      return res.status(404).json({ error: "Driver not found" });
    }

    res.json(driver);
  }
);

// GET /api/drivers — list all drivers (with optional status filter)
driverRoutes.get("/", async (req, res) => {
  const status = req.query.status as string | undefined;
  const pagination = getPagination(req);

  const whereClause = status
    ? eq(drivers.status, status as "pending" | "verified" | "suspended" | "deactivated")
    : undefined;

  const [data, totalResult] = await Promise.all([
    db
      .select()
      .from(drivers)
      .where(whereClause)
      .limit(pagination.limit)
      .offset(pagination.offset),
    db
      .select({ total: count() })
      .from(drivers)
      .where(whereClause),
  ]);

  res.json(paginatedResponse(data, totalResult[0].total, pagination));
});
