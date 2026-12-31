import { Router } from "express";
import { z } from "zod";
import {
  ah,
  chargeMock,
  HttpError,
  makePickupCode,
  MOCK_DELIVERY_FEE,
  param,
  parse,
  prisma,
  refundMock,
  requireAuth,
  requireRole,
  serializeDeal,
} from "../lib/core";

const r = Router();
r.use(["/orders", "/favorites"], requireAuth, requireRole("customer"));

const reserveSchema = z
  .object({
    dealId: z.string().min(1),
    quantity: z.number().int().min(1).max(10),
    fulfillment: z.enum(["pickup", "delivery"]).default("pickup"),
    deliveryAddress: z.string().max(300).optional(),
    paymentMethod: z.enum(["upi", "card", "wallet"]).default("upi"),
  })
  .refine((b) => b.fulfillment !== "delivery" || (b.deliveryAddress && b.deliveryAddress.trim().length >= 5), {
    message: "deliveryAddress is required for delivery",
    path: ["deliveryAddress"],
  });

const orderInclude = { deal: true, restaurant: true } as const;

// POST /api/orders — reserve a deal. Stock decrement is a single conditional UPDATE,
// so two concurrent reservations can never take the stock below zero.
r.post(
  "/orders",
  ah(async (req, res) => {
    const body = parse(reserveSchema, req.body);
    const now = new Date();

    const order = await prisma.$transaction(async (tx) => {
      const deal = await tx.deal.findUnique({ where: { id: body.dealId } });
      if (!deal || !deal.active) throw new HttpError(404, "Deal not found or no longer active");
      if (deal.windowStart > now) throw new HttpError(409, "This deal hasn't gone live yet");
      if (deal.windowEnd <= now) throw new HttpError(409, "This deal's window has ended");

      const upd = await tx.deal.updateMany({
        where: {
          id: deal.id,
          active: true,
          quantityAvailable: { gte: body.quantity },
          windowStart: { lte: now },
          windowEnd: { gt: now },
        },
        data: { quantityAvailable: { decrement: body.quantity } },
      });
      if (upd.count === 0) {
        const fresh = await tx.deal.findUnique({ where: { id: deal.id } });
        throw new HttpError(409, `Not enough stock: only ${fresh?.quantityAvailable ?? 0} left`);
      }

      const deliveryFee = body.fulfillment === "delivery" ? MOCK_DELIVERY_FEE : 0;
      const total = deal.discountedPrice * body.quantity + deliveryFee;
      const payment = await chargeMock(total, body.paymentMethod); // MOCK

      return tx.order.create({
        data: {
          userId: req.user!.id,
          dealId: deal.id,
          restaurantId: deal.restaurantId,
          quantity: body.quantity,
          unitPrice: deal.discountedPrice,
          deliveryFee,
          totalAmount: total,
          fulfillment: body.fulfillment,
          deliveryAddress: body.fulfillment === "delivery" ? body.deliveryAddress : null,
          pickupCode: makePickupCode(),
          paymentMethod: body.paymentMethod,
          paymentStatus: payment.status,
          paymentRef: payment.ref,
        },
        include: orderInclude,
      });
    }, { maxWait: 10000, timeout: 20000 });

    res.status(201).json({ order: { ...order, deal: serializeDeal(order.deal) } });
  }),
);

r.get(
  "/orders/mine",
  ah(async (req, res) => {
    const orders = await prisma.order.findMany({
      where: { userId: req.user!.id },
      include: orderInclude,
      orderBy: { createdAt: "desc" },
    });
    res.json({ orders });
  }),
);

r.get(
  "/orders/:id",
  ah(async (req, res) => {
    const order = await prisma.order.findFirst({
      where: { id: param(req, "id"), userId: req.user!.id },
      include: orderInclude,
    });
    if (!order) throw new HttpError(404, "Order not found");
    res.json({ order });
  }),
);

// Customer may cancel while still "reserved"; stock is returned.
r.post(
  "/orders/:id/cancel",
  ah(async (req, res) => {
    const order = await prisma.$transaction(async (tx) => {
      const o = await tx.order.findFirst({ where: { id: param(req, "id"), userId: req.user!.id } });
      if (!o) throw new HttpError(404, "Order not found");
      const upd = await tx.order.updateMany({
        where: { id: o.id, status: "reserved" },
        data: { status: "cancelled", paymentStatus: "refunded" },
      });
      if (upd.count === 0) throw new HttpError(409, `Order is ${o.status} and can no longer be cancelled`);
      await tx.deal.update({ where: { id: o.dealId }, data: { quantityAvailable: { increment: o.quantity } } });
      await refundMock(o.paymentRef); // MOCK
      return tx.order.findUnique({ where: { id: o.id }, include: orderInclude });
    }, { maxWait: 10000, timeout: 20000 });
    res.json({ order });
  }),
);

// ---------- favorites ----------
r.get(
  "/favorites",
  ah(async (req, res) => {
    const favs = await prisma.favorite.findMany({
      where: { userId: req.user!.id },
      include: { restaurant: true },
      orderBy: { createdAt: "desc" },
    });
    res.json({ restaurants: favs.map((f) => f.restaurant), ids: favs.map((f) => f.restaurantId) });
  }),
);

r.post(
  "/favorites/:restaurantId",
  ah(async (req, res) => {
    const restaurantId = param(req, "restaurantId");
    const rest = await prisma.restaurant.findUnique({ where: { id: restaurantId } });
    if (!rest) throw new HttpError(404, "Restaurant not found");
    await prisma.favorite.upsert({
      where: { userId_restaurantId: { userId: req.user!.id, restaurantId } },
      create: { userId: req.user!.id, restaurantId },
      update: {},
    });
    res.status(201).json({ ok: true });
  }),
);

r.delete(
  "/favorites/:restaurantId",
  ah(async (req, res) => {
    await prisma.favorite.deleteMany({ where: { userId: req.user!.id, restaurantId: param(req, "restaurantId") } });
    res.json({ ok: true });
  }),
);

export default r;
