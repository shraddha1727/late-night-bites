import { Router } from "express";
import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { ah, discountPct, HttpError, param, parse, prisma, serializeDeal } from "../lib/core";

const r = Router();

const boolish = z
  .union([z.boolean(), z.string()])
  .optional()
  .transform((v) => v === true || v === "true" || v === "1");

const listSchema = z.object({
  city: z.string().optional(),
  area: z.string().optional(),
  q: z.string().optional(),
  vegOnly: boolish,
  maxPrice: z.coerce.number().int().positive().optional(),
  sort: z.enum(["discount", "price", "price_desc", "ending"]).default("discount"),
  restaurantId: z.string().optional(),
});

// GET /api/deals — active deals whose window hasn't ended (live + upcoming)
r.get(
  "/deals",
  ah(async (req, res) => {
    const f = parse(listSchema, req.query);
    const now = new Date();
    const restaurantWhere: Prisma.RestaurantWhereInput = {};
    if (f.city) restaurantWhere.city = { equals: f.city.trim(), mode: "insensitive" };
    if (f.area) restaurantWhere.area = { equals: f.area.trim(), mode: "insensitive" };
    const where: Prisma.DealWhereInput = {
      active: true,
      windowEnd: { gt: now },
      quantityAvailable: { gt: 0 },
      restaurant: restaurantWhere,
    };
    if (f.vegOnly) where.isVeg = true;
    if (f.maxPrice) where.discountedPrice = { lte: f.maxPrice };
    if (f.restaurantId) where.restaurantId = f.restaurantId;
    if (f.q) {
      where.OR = [
        { title: { contains: f.q, mode: "insensitive" } },
        { description: { contains: f.q, mode: "insensitive" } },
        { restaurant: { name: { contains: f.q, mode: "insensitive" } } },
        { restaurant: { cuisine: { contains: f.q, mode: "insensitive" } } },
      ];
    }
    const deals = await prisma.deal.findMany({ where, include: { restaurant: true } });
    const out = deals.map((d) => serializeDeal(d, now));
    out.sort((a, b) => {
      // live deals before upcoming ones, then by chosen sort
      if (a.status !== b.status) return a.status === "live" ? -1 : 1;
      switch (f.sort) {
        case "price":
          return a.discountedPrice - b.discountedPrice;
        case "price_desc":
          return b.discountedPrice - a.discountedPrice;
        case "ending":
          return a.windowEnd.getTime() - b.windowEnd.getTime();
        default:
          return discountPct(b) - discountPct(a);
      }
    });
    res.json({ deals: out, serverTime: now });
  }),
);

r.get(
  "/deals/:id",
  ah(async (req, res) => {
    const d = await prisma.deal.findUnique({ where: { id: param(req, "id") }, include: { restaurant: true } });
    if (!d) throw new HttpError(404, "Deal not found");
    res.json({ deal: serializeDeal(d), serverTime: new Date() });
  }),
);

r.get(
  "/restaurants",
  ah(async (req, res) => {
    const city = typeof req.query.city === "string" ? req.query.city : undefined;
    const restaurants = await prisma.restaurant.findMany({
      where: city ? { city: { equals: city.trim(), mode: "insensitive" } } : {},
      orderBy: { name: "asc" },
      include: { _count: { select: { deals: { where: { active: true, windowEnd: { gt: new Date() } } } } } },
    });
    res.json({ restaurants });
  }),
);

r.get(
  "/restaurants/:id",
  ah(async (req, res) => {
    const now = new Date();
    const rest = await prisma.restaurant.findUnique({
      where: { id: param(req, "id") },
      include: { deals: { where: { active: true, windowEnd: { gt: now } }, orderBy: { windowStart: "asc" } } },
    });
    if (!rest) throw new HttpError(404, "Restaurant not found");
    const { deals, ...restaurant } = rest;
    res.json({ restaurant, deals: deals.map((d) => serializeDeal(d, now)) });
  }),
);

// GET /api/meta/locations — cities and their areas, for filters
r.get(
  "/meta/locations",
  ah(async (_req, res) => {
    const rows = await prisma.restaurant.findMany({ select: { city: true, area: true } });
    const map: Record<string, Set<string>> = {};
    for (const { city, area } of rows) (map[city] ??= new Set()).add(area);
    const cities = Object.keys(map)
      .sort()
      .map((city) => ({ city, areas: [...map[city]].sort() }));
    res.json({ cities });
  }),
);

export default r;
