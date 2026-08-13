import { Router } from "express";
import { z } from "zod";
import { eq, count } from "drizzle-orm";
import { db } from "../db/index.js";
import { attestationPartners } from "../db/schema.js";
import { validate } from "../middleware/validate.js";
import { param } from "../lib/params.js";
import { getPagination, paginatedResponse } from "../lib/pagination.js";

export const partnerRoutes = Router();

const createPartnerSchema = z.object({
  name: z.string().min(1, "Partner name is required"),
  partnerType: z.enum(["dmv", "background_check", "insurance", "fleet", "employer"]),
  publicKey: z.string().min(1, "Stellar public key is required"),
});

const updatePartnerSchema = z.object({
  name: z.string().min(1).optional(),
  partnerType: z.enum(["dmv", "background_check", "insurance", "fleet", "employer"]).optional(),
  isActive: z.boolean().optional(),
});

// POST /api/partners — register a new attestation partner
partnerRoutes.post(
  "/",
  validate(createPartnerSchema),
  async (req, res) => {
    try {
      const [partner] = await db
        .insert(attestationPartners)
        .values(req.body)
        .returning();

      res.status(201).json(partner);
    } catch (err: unknown) {
      if (err instanceof Error && err.message.includes("unique")) {
        return res.status(409).json({ error: "Public key already registered" });
      }
      throw err;
    }
  }
);

// GET /api/partners — list all attestation partners
partnerRoutes.get("/", async (req, res) => {
  const pagination = getPagination(req);

  const [data, totalResult] = await Promise.all([
    db
      .select()
      .from(attestationPartners)
      .limit(pagination.limit)
      .offset(pagination.offset),
    db.select({ total: count() }).from(attestationPartners),
  ]);

  res.json(paginatedResponse(data, totalResult[0].total, pagination));
});

// GET /api/partners/:id — get partner by ID
partnerRoutes.get("/:id", async (req, res) => {
  const [partner] = await db
    .select()
    .from(attestationPartners)
    .where(eq(attestationPartners.id, param(req, "id")))
    .limit(1);

  if (!partner) {
    return res.status(404).json({ error: "Partner not found" });
  }

  res.json(partner);
});

// PATCH /api/partners/:id — update partner
partnerRoutes.patch(
  "/:id",
  validate(updatePartnerSchema),
  async (req, res) => {
    const [partner] = await db
      .update(attestationPartners)
      .set(req.body)
      .where(eq(attestationPartners.id, param(req, "id")))
      .returning();

    if (!partner) {
      return res.status(404).json({ error: "Partner not found" });
    }

    res.json(partner);
  }
);

// POST /api/partners/:id/deactivate — deactivate a partner
partnerRoutes.post("/:id/deactivate", async (req, res) => {
  const [partner] = await db
    .update(attestationPartners)
    .set({ isActive: false })
    .where(eq(attestationPartners.id, param(req, "id")))
    .returning();

  if (!partner) {
    return res.status(404).json({ error: "Partner not found" });
  }

  res.json({ message: "Partner deactivated", partner });
});
