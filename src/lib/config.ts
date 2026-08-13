export const config = {
  port: parseInt(process.env.PORT || "3000", 10),
  databaseUrl: process.env.DATABASE_URL || "postgresql://chauffeur:chauffeur@localhost:5432/chauffeur_labs",
  stellarNetwork: process.env.STELLAR_NETWORK || "testnet",
  stellarHorizonUrl: process.env.STELLAR_HORIZON_URL || "https://horizon-testnet.stellar.org",
  stellarSorobanUrl: process.env.STELLAR_SOROBAN_URL || "https://soroban-testnet.stellar.org",
  contractId: process.env.CONTRACT_ID || "",
  nodeEnv: process.env.NODE_ENV || "development",
  corsOrigin: process.env.CORS_ORIGIN || "http://localhost:3001",
} as const;
