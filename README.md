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

### Drivers (public)
- `POST /api/drivers` — Register a new driver
- `GET /api/drivers` — List drivers (paginated, optional `?status=` filter)
- `GET /api/drivers/:id` — Get driver by ID
- `GET /api/drivers/wallet/:address` — Get driver by wallet address
- `PATCH /api/drivers/:id` — Update driver profile

### Credentials (auth required)
- `POST /api/credentials` — Issue a new SBT credential
- `GET /api/credentials` — List credentials (paginated, optional `?status=` filter)
- `GET /api/credentials/:id` — Get credential by ID
- `GET /api/credentials/driver/:driverId` — List credentials for a driver
- `POST /api/credentials/:id/revoke` — Revoke a credential

### Fleets (auth required)
- `POST /api/fleets` — Create a fleet
- `GET /api/fleets` — List fleets (paginated)
- `GET /api/fleets/:id` — Get fleet by ID
- `GET /api/fleets/:id/drivers` — List drivers in a fleet
- `POST /api/fleets/:id/drivers` — Add driver to fleet
- `DELETE /api/fleets/:fleetId/drivers/:driverId` — Remove driver from fleet

### Verification (public)
- `POST /api/verify` — Verify a credential (returns status + driver info)
- `GET /api/verify/logs/:credentialId` — Get verification history

### Trips (auth required)
- `POST /api/trips` — Record a single trip
- `POST /api/trips/batch` — Record up to 50 trips at once
- `GET /api/trips/driver/:driverId` — Get trip history for a driver
- `GET /api/trips/:id` — Get a single trip

### Attestation Partners (auth required)
- `POST /api/partners` — Register a new attestation partner
- `GET /api/partners` — List partners (paginated)
- `GET /api/partners/:id` — Get partner by ID
- `PATCH /api/partners/:id` — Update partner
- `POST /api/partners/:id/deactivate` — Deactivate a partner

### Analytics (auth required)
- `GET /api/analytics/overview` — Protocol-wide stats
- `GET /api/analytics/fleet/:id` — Fleet-specific stats
- `GET /api/analytics/verifications/recent` — Recent verification activity
- `GET /api/analytics/credentials/by-type` — Credential breakdown by type

### Webhooks (auth required)
- `POST /api/webhooks` — Register a webhook
- `GET /api/webhooks` — List registered webhooks
- `DELETE /api/webhooks/:id` — Remove a webhook

### Search (public)
- `GET /api/search?q=<query>&type=<driver|credential|fleet|all>` — Global search

### Health
- `GET /health` — Health check (returns network, contract ID, version)

## Authentication

Protected routes require an API key in the `Authorization` header:

```
Authorization: Bearer <api-key>
```

In development mode, auth is optional. A dev key is auto-seeded: `dev-key-chauffeur-labs-2026`

## Pagination

All list endpoints support pagination via query params:

```
GET /api/drivers?page=1&limit=20
```

Response includes:
```json
{
  "data": [...],
  "pagination": {
    "page": 1,
    "limit": 20,
    "total": 150,
    "totalPages": 8,
    "hasNext": true,
    "hasPrev": false
  }
}
```

## Webhooks

Register webhooks to receive real-time notifications for events:

```json
POST /api/webhooks
{
  "url": "https://your-app.com/webhook",
  "events": ["credential.issued", "credential.revoked"],
  "secret": "optional-verification-secret"
}
```

Supported events:
- `credential.issued` — New credential minted
- `credential.revoked` — Credential revoked
- `credential.expired` — Credential expired
- `driver.verified` — Driver status changed to verified
- `driver.suspended` — Driver suspended
- `trip.recorded` — New trip recorded
- `verification.completed` — Credential verified by venue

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
