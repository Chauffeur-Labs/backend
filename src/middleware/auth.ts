import type { Request, Response, NextFunction } from "express";

// In production, store these in the database with hashed keys
const API_KEYS = new Map<string, {
  name: string;
  scopes: string[];
  isActive: boolean;
}>();

// Seed a dev key if in development
if (process.env.NODE_ENV === "development") {
  API_KEYS.set("dev-key-chauffeur-labs-2026", {
    name: "Development Key",
    scopes: ["*"],
    isActive: true,
  });
}

export function registerApiKey(key: string, name: string, scopes: string[]) {
  API_KEYS.set(key, { name, scopes, isActive: true });
}

export function revokeApiKey(key: string): boolean {
  const entry = API_KEYS.get(key);
  if (!entry) return false;
  entry.isActive = false;
  return true;
}

export function requireAuth(requiredScope?: string) {
  return (req: Request, res: Response, next: NextFunction) => {
    // Skip auth in development if no Authorization header
    if (process.env.NODE_ENV === "development" && !req.headers.authorization) {
      return next();
    }

    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({
        error: "Missing or invalid Authorization header",
        message: "Use: Authorization: Bearer <api-key>",
      });
    }

    const apiKey = authHeader.slice(7);
    const entry = API_KEYS.get(apiKey);

    if (!entry || !entry.isActive) {
      return res.status(401).json({ error: "Invalid or inactive API key" });
    }

    if (requiredScope && !entry.scopes.includes("*") && !entry.scopes.includes(requiredScope)) {
      return res.status(403).json({
        error: "Insufficient permissions",
        required: requiredScope,
        granted: entry.scopes,
      });
    }

    // Attach key info to request for downstream use
    (req as Request & { apiKeyName?: string }).apiKeyName = entry.name;
    next();
  };
}
