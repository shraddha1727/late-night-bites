import express from "express";
import cors from "cors";
import { errorHandler, PORT, prisma } from "./lib/core";
import authRoutes from "./routes/auth";
import publicRoutes from "./routes/public";
import customerRoutes from "./routes/customer";
import partnerRoutes from "./routes/partner";

const app = express();
app.use(cors());
app.use(express.json());

app.get("/api/health", async (_req, res) => {
  await prisma.$queryRaw`SELECT 1`;
  res.json({ ok: true, service: "moonbite-api", time: new Date() });
});

app.use("/api/auth", authRoutes);
app.use("/api/partner", partnerRoutes);
app.use("/api", publicRoutes);
app.use("/api", customerRoutes);

app.use((_req, res) => {
  res.status(404).json({ error: "Not found" });
});
app.use(errorHandler);

if (!process.env.VERCEL) app.listen(PORT, () => {
  console.log(`Moonbite API listening on http://localhost:${PORT}`);
});

export default app;
