import "dotenv/config";
import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { PrismaClient, type Deal, type Restaurant } from "@prisma/client";
import type { ZodType } from "zod";

export const PORT = Number(process.env.PORT || 4003);
export const JWT_SECRET = process.env.JWT_SECRET || "dev-secret-change-me";
export const prisma = new PrismaClient();

// ---------- auth ----------
export type Role = "customer" | "restaurant";
export interface AuthUser {
  id: string;
  role: Role;
  email: string;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export function signToken(u: AuthUser) {
  return jwt.sign(u, JWT_SECRET, { expiresIn: "7d" });
}

export function requireAuth(req: Request, res: Response, next: NextFunction) {
  const h = req.headers.authorization || "";
  const token = h.startsWith("Bearer ") ? h.slice(7) : null;
  if (!token) return res.status(401).json({ error: "Missing token" });
  try {
    const p = jwt.verify(token, JWT_SECRET) as AuthUser;
    req.user = { id: p.id, role: p.role, email: p.email };
    next();
  } catch {
    return res.status(401).json({ error: "Invalid or expired token" });
  }
}

export function requireRole(role: Role) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user) return res.status(401).json({ error: "Unauthorized" });
    if (req.user.role !== role) return res.status(403).json({ error: `Only ${role} accounts can do this` });
    next();
  };
}

// ---------- http helpers ----------
export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export function parse<T>(schema: ZodType<T>, data: unknown): T {
  const r = schema.safeParse(data);
  if (!r.success) {
    const msg = r.error.issues.map((i) => `${i.path.join(".") || "body"}: ${i.message}`).join("; ");
    throw new HttpError(400, msg);
  }
  return r.data;
}

type Handler = (req: Request, res: Response, next: NextFunction) => Promise<unknown> | unknown;
export const ah = (fn: Handler) => (req: Request, res: Response, next: NextFunction) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
  // body-parser errors (malformed JSON, payload too large, ...) carry a 4xx status
  const e = err as { type?: string; status?: number; statusCode?: number } | null;
  const st = e?.status ?? e?.statusCode;
  if (e?.type === "entity.parse.failed") return res.status(400).json({ error: "Malformed JSON body" });
  if (typeof st === "number" && st >= 400 && st < 500) {
    return res.status(st).json({ error: st === 413 ? "Request body too large" : "Bad request" });
  }
  console.error(err);
  return res.status(500).json({ error: "Internal server error" });
}

export const param = (req: Request, key: string) => String(req.params[key]);

// ---------- deals ----------
export type DealStatus = "live" | "upcoming" | "ended" | "sold_out" | "inactive";

export function dealStatus(d: Deal, now = new Date()): DealStatus {
  if (!d.active) return "inactive";
  if (d.windowEnd <= now) return "ended";
  if (d.quantityAvailable <= 0) return "sold_out";
  if (d.windowStart > now) return "upcoming";
  return "live";
}

export function discountPct(d: Pick<Deal, "originalPrice" | "discountedPrice">) {
  if (d.originalPrice <= 0) return 0;
  return Math.round(((d.originalPrice - d.discountedPrice) / d.originalPrice) * 100);
}

export function serializeDeal<T extends Deal & { restaurant?: Restaurant }>(d: T, now = new Date()) {
  return {
    ...d,
    discountPct: discountPct(d),
    status: dealStatus(d, now),
    secondsToStart: Math.max(0, Math.floor((d.windowStart.getTime() - now.getTime()) / 1000)),
  };
}

export function makePickupCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let s = "";
  for (let i = 0; i < 6; i++) s += chars[Math.floor(Math.random() * chars.length)];
  return s;
}

// ---------- MOCK payments / delivery ----------
// MOCK: payment gateway always succeeds and returns a fake reference.
export async function chargeMock(amountInr: number, method: string) {
  return {
    status: "paid" as const,
    ref: `MOCKPAY-${method.toUpperCase()}-${Date.now().toString(36).toUpperCase()}-${amountInr}`,
  };
}
// MOCK: refund is a no-op that "succeeds".
export async function refundMock(ref: string) {
  return { status: "refunded" as const, ref };
}
// MOCK: flat delivery fee, no courier integration.
export const MOCK_DELIVERY_FEE = 40;
