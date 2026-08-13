import type { Request } from "express";

/** Extract a single param value from Express 5's string | string[] type */
export function param(req: Request, key: string): string {
  const val = req.params[key];
  return Array.isArray(val) ? val[0] : val;
}
