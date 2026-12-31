"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { api, inr, timeOf, type Order } from "@/lib/api";
import Guard from "@/components/Guard";
import { ErrorBox, OrderStatusBadge, Spinner } from "@/components/ui";

function OrdersList() {
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [err, setErr] = useState("");

  const load = useCallback(() => {
    api<{ orders: Order[] }>("/orders/mine").then((r) => setOrders(r.orders)).catch((e) => setErr(e.message));
  }, []);
  useEffect(() => {
    load();
    const t = setInterval(load, 15000); // poll so "ready" shows up without refresh
    return () => clearInterval(t);
  }, [load]);

  if (err) return <ErrorBox msg={err} />;
  if (!orders) return <Spinner />;

  const active = orders.filter((o) => o.status === "reserved" || o.status === "ready");
  const past = orders.filter((o) => o.status === "completed" || o.status === "cancelled");

  const Row = ({ o }: { o: Order }) => (
    <Link
      href={`/orders/${o.id}`}
      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4 transition hover:border-amber-300/40"
    >
      <div>
        <p className="font-semibold text-white">
          {o.quantity} × {o.deal.title}
        </p>
        <p className="text-sm text-slate-400">
          {o.restaurant?.name} · {o.fulfillment === "pickup" ? `Pickup ${timeOf(o.deal.windowStart)}–${timeOf(o.deal.windowEnd)}` : "Delivery"}
        </p>
      </div>
      <div className="flex items-center gap-4">
        {(o.status === "reserved" || o.status === "ready") && (
          <span className="rounded-lg bg-white/5 px-2.5 py-1 font-mono text-sm tracking-widest text-amber-200">{o.pickupCode}</span>
        )}
        <span className="text-sm text-slate-300">{inr(o.totalAmount)}</span>
        <OrderStatusBadge status={o.status} />
      </div>
    </Link>
  );

  return (
    <div className="space-y-8">
      <h1 className="text-3xl font-bold text-white">My orders</h1>
      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-slate-200">Active</h2>
        {active.length === 0 ? (
          <p className="text-slate-500">
            Nothing reserved. <Link href="/" className="text-amber-300">Find tonight&apos;s deals →</Link>
          </p>
        ) : (
          active.map((o) => <Row key={o.id} o={o} />)
        )}
      </section>
      {past.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-semibold text-slate-200">Past</h2>
          {past.map((o) => <Row key={o.id} o={o} />)}
        </section>
      )}
    </div>
  );
}

export default function OrdersPage() {
  return (
    <Guard role="customer">
      <OrdersList />
    </Guard>
  );
}
