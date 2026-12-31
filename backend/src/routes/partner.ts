import { Router } from "express";
import { z } from "zod";
import { ah, HttpError, param, parse, prisma, refundMock, requireAuth, requireRole, serializeDeal } from "../lib/core";

// Restaurant-partner API, mounted at /api/partner
const r = Router();
r.use(requireAuth, requireRole("restaurant"));

const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:MM (24h)");

const profileSchema = z.object({
  name: z.string().min(2).max(80),
  area: z.string().min(2).max(60),
  city: z.string().min(2).max(60),
  cuisine: z.string().min(2).max(60),
  address: z.string().max(200).optional().default(""),
  closingTime: hhmm,
  imageUrl: z.string().url().or(z.literal("")).optional().default(""),
});

// z.coerce.date() turns garbage into an Invalid Date and reports "expected date, received Date".
// Give a clear message instead.
const dateField = () =>
  z.coerce.date({ error: `must be a valid date/time (ISO 8601, e.g. 2026-01-31T21:30:00Z)` });

const dealBase = z.object({
  title: z.string().min(2).max(80),
  isSurpriseBag: z.boolean().default(false),
  description: z.string().max(500).default(""),
  originalPrice: z.number().int().positive(),
  discountedPrice: z.number().int().positive(),
  quantityTotal: z.number().int().min(1).max(500),
  isVeg: z.boolean().default(true),
  estWeightKg: z.number().positive().max(10).default(0.4),
  windowStart: dateField(),
  windowEnd: dateField(),
  imageUrl: z.string().url().or(z.literal("")).optional().default(""),
});

const createDealSchema = dealBase
  .refine((d) => d.discountedPrice < d.originalPrice, { message: "Discounted price must be below original", path: ["discountedPrice"] })
  .refine((d) => d.windowEnd > d.windowStart, { message: "Window end must be after start", path: ["windowEnd"] });

const updateDealSchema = dealBase
  .partial()
  .extend({
    active: z.boolean().optional(),
    quantityAvailable: z.number().int().min(0).max(500).optional(),
  });

async function myRestaurant(userId: string) {
  const rest = await prisma.restaurant.findUnique({ where: { ownerId: userId } });
  if (!rest) throw new HttpError(404, "Create your restaurant profile first");
  return rest;
}

// ---------- profile ----------
r.get(
  "/restaurant",
  ah(async (req, res) => {
    const rest = await prisma.restaurant.findUnique({ where: { ownerId: req.user!.id } });
    res.json({ restaurant: rest });
  }),
);

r.put(
  "/restaurant",
  ah(async (req, res) => {
    const body = parse(profileSchema, req.body);
    const rest = await prisma.restaurant.upsert({
      where: { ownerId: req.user!.id },
      create: { ...body, ownerId: req.user!.id },
      update: body,
    });
    res.json({ restaurant: rest });
  }),
);

// ---------- deals ----------
r.get(
  "/deals",
  ah(async (req, res) => {
    const rest = await myRestaurant(req.user!.id);
    const deals = await prisma.deal.findMany({ where: { restaurantId: rest.id }, orderBy: { windowStart: "desc" } });
    const now = new Date();
    res.json({ deals: deals.map((d) => serializeDeal(d, now)) });
  }),
);

r.post(
  "/deals",
  ah(async (req, res) => {
    const rest = await myRestaurant(req.user!.id);
    const body = parse(createDealSchema, req.body);
    const deal = await prisma.deal.create({
      data: { ...body, restaurantId: rest.id, quantityAvailable: body.quantityTotal },
    });
    res.status(201).json({ deal: serializeDeal(deal) });
  }),
);

r.patch(
  "/deals/:id",
  ah(async (req, res) => {
    const rest = await myRestaurant(req.user!.id);
    const existing = await prisma.deal.findFirst({ where: { id: param(req, "id"), restaurantId: rest.id } });
    if (!existing) throw new HttpError(404, "Deal not found");
    const body = parse(updateDealSchema, req.body);
    const merged = { ...existing, ...body };
    if (merged.discountedPrice >= merged.originalPrice) throw new HttpError(400, "Discounted price must be below original");
    if (merged.windowEnd <= merged.windowStart) throw new HttpError(400, "Window end must be after start");

    const data: Record<string, unknown> = { ...body };
    // If total quantity changes, shift available stock by the same delta (never below 0).
    if (body.quantityTotal !== undefined && body.quantityAvailable === undefined) {
      const delta = body.quantityTotal - existing.quantityTotal;
      data.quantityAvailable = Math.max(0, existing.quantityAvailable + delta);
    }
    // Available stock can never exceed the total quantity.
    if (typeof data.quantityAvailable === "number") {
      data.quantityAvailable = Math.min(data.quantityAvailable, merged.quantityTotal);
    } else if (existing.quantityAvailable > merged.quantityTotal) {
      data.quantityAvailable = merged.quantityTotal;
    }
    const deal = await prisma.deal.update({ where: { id: existing.id }, data });
    res.json({ deal: serializeDeal(deal) });
  }),
);

r.post(
  "/deals/:id/deactivate",
  ah(async (req, res) => {
    const rest = await myRestaurant(req.user!.id);
    const upd = await prisma.deal.updateMany({ where: { id: param(req, "id"), restaurantId: rest.id }, data: { active: false } });
    if (upd.count === 0) throw new HttpError(404, "Deal not found");
    res.json({ ok: true });
  }),
);

// ---------- orders ----------
r.get(
  "/orders",
  ah(async (req, res) => {
    const rest = await myRestaurant(req.user!.id);
    const status = typeof req.query.status === "string" ? req.query.status : undefined;
    const orders = await prisma.order.findMany({
      where: { restaurantId: rest.id, ...(status ? { status } : {}) },
      include: { deal: true, user: { select: { id: true, name: true, email: true, phone: true } } },
      orderBy: { createdAt: "desc" },
    });
    res.json({ orders });
  }),
);

const transitions: Record<string, string[]> = {
  reserved: ["ready", "cancelled"],
  ready: ["completed", "cancelled"],
  completed: [],
  cancelled: [],
};

const statusSchema = z.object({
  status: z.enum(["ready", "completed", "cancelled"]),
  pickupCode: z.string().optional(), // optional verification when marking completed
});

r.patch(
  "/orders/:id/status",
  ah(async (req, res) => {
    const rest = await myRestaurant(req.user!.id);
    const body = parse(statusSchema, req.body);
    const order = await prisma.$transaction(async (tx) => {
      const o = await tx.order.findFirst({ where: { id: param(req, "id"), restaurantId: rest.id } });
      if (!o) throw new HttpError(404, "Order not found");
      if (!transitions[o.status]?.includes(body.status)) {
        throw new HttpError(409, `Cannot move order from ${o.status} to ${body.status}`);
      }
      if (body.status === "completed" && body.pickupCode && body.pickupCode.toUpperCase() !== o.pickupCode) {
        throw new HttpError(400, "Pickup code does not match");
      }
      const upd = await tx.order.updateMany({
        where: { id: o.id, status: o.status },
        data: { status: body.status, ...(body.status === "cancelled" ? { paymentStatus: "refunded" } : {}) },
      });
      if (upd.count === 0) throw new HttpError(409, "Order was updated concurrently, retry");
      if (body.status === "cancelled") {
        await tx.deal.update({ where: { id: o.dealId }, data: { quantityAvailable: { increment: o.quantity } } });
        await refundMock(o.paymentRef); // MOCK
      }
      return tx.order.findUnique({ where: { id: o.id }, include: { deal: true } });
    }, { maxWait: 10000, timeout: 20000 });
    res.json({ order });
  }),
);

// ---------- stats ----------
r.get(
  "/stats",
  ah(async (req, res) => {
    const rest = await myRestaurant(req.user!.id);
    const orders = await prisma.order.findMany({
      where: { restaurantId: rest.id, status: { not: "cancelled" } },
      include: { deal: { select: { estWeightKg: true, originalPrice: true } } },
    });
    // Headline numbers (revenue, food saved, portions, customer savings) count COMPLETED orders only.
    // Reserved/ready orders are reported separately as "pending" so nothing is double-counted.
    let revenue = 0,
      foodSavedKg = 0,
      mealsSaved = 0,
      customerSavings = 0,
      pendingRevenue = 0,
      pendingMeals = 0;
    const byStatus: Record<string, number> = { reserved: 0, ready: 0, completed: 0 };
    for (const o of orders) {
      byStatus[o.status] = (byStatus[o.status] || 0) + 1;
      if (o.status !== "completed") {
        pendingRevenue += o.totalAmount - o.deliveryFee;
        pendingMeals += o.quantity;
        continue;
      }
      revenue += o.totalAmount - o.deliveryFee;
      foodSavedKg += o.quantity * o.deal.estWeightKg;
      mealsSaved += o.quantity;
      customerSavings += (o.deal.originalPrice - o.unitPrice) * o.quantity;
    }
    const cancelled = await prisma.order.count({ where: { restaurantId: rest.id, status: "cancelled" } });
    const activeDeals = await prisma.deal.count({ where: { restaurantId: rest.id, active: true, windowEnd: { gt: new Date() } } });
    res.json({
      revenue,
      foodSavedKg: Math.round(foodSavedKg * 10) / 10,
      co2SavedKg: Math.round(foodSavedKg * 2.5 * 10) / 10, // rough estimate: ~2.5 kg CO2e per kg food waste avoided
      mealsSaved,
      customerSavings,
      pending: { revenue: pendingRevenue, meals: pendingMeals, orders: byStatus.reserved + byStatus.ready },
      basis: "completed",
      orders: { ...byStatus, cancelled, total: orders.length + cancelled },
      activeDeals,
    });
  }),
);

export default r;
