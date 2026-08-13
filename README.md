# Chauffeur Labs Backend

API server for the Chauffeur Labs on-chain credential protocol. Handles driver registration, credential issuance, fleet management, trip recording, and on-chain verification.

## Tech Stack

- **Runtime:** Node.js + TypeScript
- **Framework:** Express 5
- **Database:** PostgreSQL with Drizzle ORM
- **Validation:** Zod
- **Blockchain:** Stellar Soroban (via @stellar/stellar-sdk)

## Getting Started

```bash
npm install
cp .env.example .env   # edit with your database URL
npm run db:push         # apply schema to database
npm run dev             # start dev server on port 3000
```

## API Routes

### Drivers
- `POST /api/drivers` — Register a new driver
- `GET /api/drivers` — List all drivers (optional `?status=` filter)
- `GET /api/drivers/:id` — Get driver by ID
- `GET /api/drivers/wallet/:address` — Get driver by wallet address
- `PATCH /api/drivers/:id` — Update driver profile

### Credentials
- `POST /api/credentials` — Issue a new SBT credential
- `GET /api/credentials` — List all credentials (optional `?status=` filter)
- `GET /api/credentials/:id` — Get credential by ID
- `GET /api/credentials/driver/:driverId` — List credentials for a driver
- `POST /api/credentials/:id/revoke` — Revoke a credential

### Fleets
- `POST /api/fleets` — Create a fleet
- `GET /api/fleets` — List all fleets
- `GET /api/fleets/:id` — Get fleet by ID
- `GET /api/fleets/:id/drivers` — List drivers in a fleet
- `POST /api/fleets/:id/drivers` — Add driver to fleet
- `DELETE /api/fleets/:fleetId/drivers/:driverId` — Remove driver from fleet

### Verification
- `POST /api/verify` — Verify a credential (returns status + driver info)
- `GET /api/verify/logs/:credentialId` — Get verification history

### Trips
- `POST /api/trips` — Record a single trip
- `POST /api/trips/batch` — Record up to 50 trips at once
- `GET /api/trips/driver/:driverId` — Get trip history for a driver
- `GET /api/trips/:id` — Get a single trip

## Database Schema

7 tables:
- `drivers` — Driver profiles with wallet addresses and license info
- `credentials` — SBT credentials issued to drivers
- `fleets` — Fleet management entities
- `fleet_drivers` — Many-to-many fleet ↔ driver relationships
- `verification_logs` — Audit trail of credential verifications
- `trip_records` — On-chain trip records with merkle root anchors
- `attestation_partners` — Authorized credential issuers

## Scripts

```bash
npm run dev          # Start dev server with hot reload
npm run build        # Compile TypeScript
npm run start        # Run compiled output
npm run db:generate  # Generate Drizzle migration
npm run db:migrate   # Run migrations
npm run db:push      # Push schema directly to database
npm run db:studio    # Open Drizzle Studio
npm run typecheck    # Check types without emitting
```
