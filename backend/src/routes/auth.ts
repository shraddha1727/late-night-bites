import { Router } from "express";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { ah, HttpError, parse, prisma, requireAuth, signToken, type Role } from "../lib/core";

const r = Router();

const signupSchema = z.object({
  email: z.string().email().transform((s) => s.toLowerCase().trim()),
  password: z.string().min(6),
  name: z.string().min(1).max(80),
  role: z.enum(["customer", "restaurant"]).default("customer"),
  phone: z.string().max(20).optional(),
});

const loginSchema = z.object({
  email: z.string().email().transform((s) => s.toLowerCase().trim()),
  password: z.string().min(1),
});

function publicUser(u: { id: string; email: string; name: string; role: string; phone: string | null }) {
  return { id: u.id, email: u.email, name: u.name, role: u.role, phone: u.phone };
}

r.post(
  "/signup",
  ah(async (req, res) => {
    const body = parse(signupSchema, req.body);
    const exists = await prisma.user.findUnique({ where: { email: body.email } });
    if (exists) throw new HttpError(409, "Email already registered");
    const user = await prisma.user.create({
      data: {
        email: body.email,
        name: body.name,
        role: body.role,
        phone: body.phone,
        passwordHash: await bcrypt.hash(body.password, 10),
      },
    });
    const token = signToken({ id: user.id, role: user.role as Role, email: user.email });
    res.status(201).json({ token, user: publicUser(user) });
  }),
);

r.post(
  "/login",
  ah(async (req, res) => {
    const body = parse(loginSchema, req.body);
    const user = await prisma.user.findUnique({ where: { email: body.email } });
    if (!user || !(await bcrypt.compare(body.password, user.passwordHash))) {
      throw new HttpError(401, "Invalid email or password");
    }
    const token = signToken({ id: user.id, role: user.role as Role, email: user.email });
    res.json({ token, user: publicUser(user) });
  }),
);

r.get(
  "/me",
  requireAuth,
  ah(async (req, res) => {
    const user = await prisma.user.findUnique({
      where: { id: req.user!.id },
      include: { restaurant: true },
    });
    if (!user) throw new HttpError(404, "User not found");
    res.json({ user: publicUser(user), restaurant: user.restaurant });
  }),
);

export default r;
