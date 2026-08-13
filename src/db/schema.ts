import {
  pgTable,
  text,
  timestamp,
  uuid,
  pgEnum,
  index,
  integer,
  boolean,
} from "drizzle-orm/pg-core";

// ── Enums ──────────────────────────────────────────────

export const credentialStatusEnum = pgEnum("credential_status", [
  "active",
  "expired",
  "revoked",
  "suspended",
]);

export const credentialTypeEnum = pgEnum("credential_type", [
  "chauffeur_class_a",
  "chauffeur_class_b",
  "valet_attendant",
  "fleet_operator",
]);

export const driverStatusEnum = pgEnum("driver_status", [
  "pending",
  "verified",
  "suspended",
  "deactivated",
]);

// ── Attestation Partners ───────────────────────────────

export const attestationPartners = pgTable("attestation_partners", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  partnerType: text("partner_type").notNull(), // dmv, background_check, insurance, fleet
  publicKey: text("public_key").notNull().unique(), // Stellar public key
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

// ── Drivers ────────────────────────────────────────────

export const drivers = pgTable(
  "drivers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    walletAddress: text("wallet_address").notNull().unique(), // Stellar public key
    fullName: text("full_name").notNull(),
    email: text("email"),
    phone: text("phone"),
    licenseNumber: text("license_number"),
    licenseState: text("license_state"),
    licenseExpiry: timestamp("license_expiry", { withTimezone: true }),
    backgroundCheckDate: timestamp("background_check_date", {
      withTimezone: true,
    }),
    status: driverStatusEnum("status").notNull().default("pending"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("drivers_wallet_idx").on(table.walletAddress),
    index("drivers_status_idx").on(table.status),
  ]
);

// ── Credentials (SBTs) ─────────────────────────────────

export const credentials = pgTable(
  "credentials",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    driverId: uuid("driver_id")
      .notNull()
      .references(() => drivers.id),
    credentialType: credentialTypeEnum("credential_type").notNull(),
    status: credentialStatusEnum("status").notNull().default("active"),
    issuedBy: uuid("issued_by")
      .notNull()
      .references(() => attestationPartners.id),
    sbtTokenHash: text("sbt_token_hash"), // on-chain SBT hash
    issuedAt: timestamp("issued_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    revocationReason: text("revocation_reason"),
    metadataHash: text("metadata_hash"), // hash of off-chain encrypted data
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("credentials_driver_idx").on(table.driverId),
    index("credentials_status_idx").on(table.status),
    index("credentials_sbt_hash_idx").on(table.sbtTokenHash),
  ]
);

// ── Fleets ─────────────────────────────────────────────

export const fleets = pgTable("fleets", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  ownerWallet: text("owner_wallet").notNull(), // fleet manager's Stellar key
  contactEmail: text("contact_email"),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

// ── Fleet ↔ Driver join ────────────────────────────────

export const fleetDrivers = pgTable(
  "fleet_drivers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    fleetId: uuid("fleet_id")
      .notNull()
      .references(() => fleets.id),
    driverId: uuid("driver_id")
      .notNull()
      .references(() => drivers.id),
    joinedAt: timestamp("joined_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    isActive: boolean("is_active").notNull().default(true),
  },
  (table) => [
    index("fleet_drivers_fleet_idx").on(table.fleetId),
    index("fleet_drivers_driver_idx").on(table.driverId),
  ]
);

// ── Verification Logs ──────────────────────────────────

export const verificationLogs = pgTable(
  "verification_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    credentialId: uuid("credential_id")
      .notNull()
      .references(() => credentials.id),
    verifierAddress: text("verifier_address").notNull(), // venue's Stellar key
    verifiedAt: timestamp("verified_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    result: text("result").notNull(), // valid, expired, revoked, not_found
    venueName: text("venue_name"),
  },
  (table) => [
    index("verification_credential_idx").on(table.credentialId),
    index("verification_verifier_idx").on(table.verifierAddress),
  ]
);

// ── Trip Records ───────────────────────────────────────

export const tripRecords = pgTable(
  "trip_records",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    driverId: uuid("driver_id")
      .notNull()
      .references(() => drivers.id),
    credentialId: uuid("credential_id").references(() => credentials.id),
    origin: text("origin"),
    destination: text("destination"),
    distanceKm: integer("distance_km"),
    fareAmount: text("fare_amount"), // stored as text for precision
    fareCurrency: text("fare_currency").default("USD"),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    onChainHash: text("on_chain_hash"), // merkle root anchor
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("trips_driver_idx").on(table.driverId),
    index("trips_credential_idx").on(table.credentialId),
  ]
);
