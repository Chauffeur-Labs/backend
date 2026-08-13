import { Router } from "express";
import { z } from "zod";
import { eq, and, count } from "drizzle-orm";
import { db } from "../db/index.js";
import { credentials, drivers, attestationPartners } from "../db/schema.js";
import { validate } from "../middleware/validate.js";
import { param } from "../lib/params.js";
import { getPagination, paginatedResponse } from "../lib/pagination.js";

export const credentialRoutes = Router();

const issueCredentialSchema = z.object({
  driverId: z.string().uuid(),
  credentialType: z.enum([
    "chauffeur_class_a",
    "chauffeur_class_b",
    "valet_attendant",
    "fleet_operator",
  ]),
  issuedBy: z.string().uuid(), // attestation partner ID
  expiresAt: z.string().datetime().optional(),
  metadataHash: z.string().optional(),
});

const revokeCredentialSchema = z.object({
  reason: z.string().min(1, "Revocation reason is required"),
});

// POST /api/credentials — issue a new credential
credentialRoutes.post(
  "/",
  validate(issueCredentialSchema),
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

    // Verify attestation partner exists and is active
    const [partner] = await db
      .select()
      .from(attestationPartners)
      .where(
        and(
          eq(attestationPartners.id, data.issuedBy),
          eq(attestationPartners.isActive, true)
        )
      )
      .limit(1);

    if (!partner) {
      return res
        .status(404)
        .json({ error: "Attestation partner not found or inactive" });
    }

    // Check for existing active credential of same type
    const [existing] = await db
      .select()
      .from(credentials)
      .where(
        and(
          eq(credentials.driverId, data.driverId),
          eq(credentials.credentialType, data.credentialType),
          eq(credentials.status, "active")
        )
      )
      .limit(1);

    if (existing) {
      return res.status(409).json({
        error: "Driver already has an active credential of this type",
      });
    }

    const [credential] = await db
      .insert(credentials)
      .values({
        driverId: data.driverId,
        credentialType: data.credentialType,
        issuedBy: data.issuedBy,
        expiresAt: data.expiresAt ? new Date(data.expiresAt) : undefined,
        metadataHash: data.metadataHash,
      })
      .returning();

    // Update driver status to verified if they were pending
    if (driver.status === "pending") {
      await db
        .update(drivers)
        .set({ status: "verified", updatedAt: new Date() })
        .where(eq(drivers.id, data.driverId));
    }

    res.status(201).json(credential);
  }
);

// GET /api/credentials/:id — get credential by ID
credentialRoutes.get("/:id", async (req, res) => {
  const [credential] = await db
    .select()
    .from(credentials)
    .where(eq(credentials.id, param(req, "id")))
    .limit(1);

  if (!credential) {
    return res.status(404).json({ error: "Credential not found" });
  }

  res.json(credential);
});

// GET /api/credentials/driver/:driverId — list credentials for a driver
credentialRoutes.get("/driver/:driverId", async (req, res) => {
  const results = await db
    .select()
    .from(credentials)
    .where(eq(credentials.driverId, param(req, "driverId")));

  res.json(results);
});

// POST /api/credentials/:id/revoke — revoke a credential
credentialRoutes.post(
  "/:id/revoke",
  validate(revokeCredentialSchema),
  async (req, res) => {
    const [credential] = await db
      .update(credentials)
      .set({
        status: "revoked",
        revokedAt: new Date(),
        revocationReason: req.body.reason,
      })
      .where(eq(credentials.id, param(req, "id")))
      .returning();

    if (!credential) {
      return res.status(404).json({ error: "Credential not found" });
    }

    res.json(credential);
  }
);

// GET /api/credentials — list all credentials (with optional status filter)
credentialRoutes.get("/", async (req, res) => {
  const status = req.query.status as string | undefined;
  const pagination = getPagination(req);

  const whereClause = status
    ? eq(credentials.status, status as "active" | "expired" | "revoked" | "suspended")
    : undefined;

  const [data, totalResult] = await Promise.all([
    db
      .select()
      .from(credentials)
      .where(whereClause)
      .limit(pagination.limit)
      .offset(pagination.offset),
    db
      .select({ total: count() })
      .from(credentials)
      .where(whereClause),
  ]);

  res.json(paginatedResponse(data, totalResult[0].total, pagination));
});
