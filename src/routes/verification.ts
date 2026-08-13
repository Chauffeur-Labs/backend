import { Router } from "express";
import { z } from "zod";
import { eq, and } from "drizzle-orm";
import { db } from "../db/index.js";
import { credentials, drivers, verificationLogs } from "../db/schema.js";
import { validate } from "../middleware/validate.js";
import { param } from "../lib/params.js";

export const verificationRoutes = Router();

const verifySchema = z.object({
  credentialId: z.string().uuid(),
  verifierAddress: z.string().min(1, "Verifier address is required"),
  venueName: z.string().optional(),
});

// POST /api/verify — verify a credential
verificationRoutes.post(
  "/",
  validate(verifySchema),
  async (req, res) => {
    const { credentialId, verifierAddress, venueName } = req.body;

    // Look up credential with driver info
    const [credential] = await db
      .select()
      .from(credentials)
      .where(eq(credentials.id, credentialId))
      .limit(1);

    if (!credential) {
      // Log the failed verification attempt
      return res.json({
        valid: false,
        result: "not_found",
        message: "Credential not found",
      });
    }

    let result: string;
    let message: string;

    if (credential.status === "revoked") {
      result = "revoked";
      message = `Credential revoked: ${credential.revocationReason || "No reason provided"}`;
    } else if (credential.status === "suspended") {
      result = "suspended";
      message = "Credential is temporarily suspended";
    } else if (
      credential.expiresAt &&
      new Date(credential.expiresAt) < new Date()
    ) {
      result = "expired";
      message = "Credential has expired";
    } else if (credential.status === "active") {
      result = "valid";
      message = "Credential is valid and active";
    } else {
      result = "invalid";
      message = `Credential status: ${credential.status}`;
    }

    // Log the verification
    await db.insert(verificationLogs).values({
      credentialId,
      verifierAddress,
      result,
      venueName,
    });

    // If valid, also return driver info
    let driverInfo = null;
    if (result === "valid") {
      const [driver] = await db
        .select({
          fullName: drivers.fullName,
          licenseState: drivers.licenseState,
          status: drivers.status,
        })
        .from(drivers)
        .where(eq(drivers.id, credential.driverId))
        .limit(1);
      driverInfo = driver;
    }

    res.json({
      valid: result === "valid",
      result,
      message,
      credential: {
        type: credential.credentialType,
        issuedAt: credential.issuedAt,
        expiresAt: credential.expiresAt,
      },
      driver: driverInfo,
    });
  }
);

// GET /api/verify/logs/:credentialId — get verification history for a credential
verificationRoutes.get("/logs/:credentialId", async (req, res) => {
  const results = await db
    .select()
    .from(verificationLogs)
    .where(eq(verificationLogs.credentialId, param(req, "credentialId")))
    .orderBy(verificationLogs.verifiedAt);

  res.json(results);
});
