"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { api, inr, timeOf, type Order, type OrderStatus } from "@/lib/api";
import Guard from "@/components/Guard";
import { btnGhost, ErrorBox, OrderStatusBadge, Spinner } from "@/components/ui";

const steps: OrderStatus[] = ["reserved", "ready", "completed"];

function OrderDetail() {
  const { id } = useParams<{ id: string }>();
  const [order, setOrder] = useState<Order | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    api<{ order: Order }>(`/orders/${id}`).then((r) => setOrder(r.order)).catch((e) => setErr(e.message));
  }, [id]);
  useEffect(() => {
    load();
    const t = setInterval(load, 10000);
    return () => clearInterval(t);
  }, [load]);

  async function cancel() {
    if (!confirm("Cancel this reservation? Your mock payment will be refunded.")) return;
    setBusy(true);
    try {
      const r = await api<{ order: Order }>(`/orders/${id}/cancel`, { method: "POST" });
      setOrder(r.order);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  if (err && !order) return <ErrorBox msg={err} />;
  if (!order) return <Spinner />;
  const idx = steps.indexOf(order.status);

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <Link href="/orders" className="text-sm text-slate-400 hover:text-white">← My orders</Link>
      <div className="rounded-3xl border border-white/10 bg-gradient-to-br from-indigo-950/70 to-violet-950/50 p-8 text-center">
        <p className="text-sm uppercase tracking-widest text-slate-400">Pickup code</p>
        <p className={`mt-2 font-mono text-5xl font-bold tracking-[0.3em] ${order.status === "cancelled" ? "text-slate-600 line-through" : "text-amber-300"}`}>
          {order.pickupCode}
        </p>
        <p className="mt-3 text-sm text-slate-400">
          {order.fulfillment === "pickup"
            ? `Show this at ${order.restaurant?.name} between ${timeOf(order.deal.windowStart)} and ${timeOf(order.deal.windowEnd)}`
            : `Mock delivery to: ${order.deliveryAddress}`}
        </p>
        <div className="mt-4"><OrderStatusBadge status={order.status} /></div>
      </div>

      {order.status !== "cancelled" && (
        <ol className="flex items-center justify-between gap-2">
          {steps.map((s, i) => (
            <li key={s} className="flex flex-1 flex-col items-center gap-2">
              <span className={`h-3 w-3 rounded-full ${i <= idx ? "bg-amber-300 shadow-[0_0_12px_rgba(252,211,77,0.7)]" : "bg-white/15"}`} />
              <span className={`text-xs capitalize ${i <= idx ? "text-amber-200" : "text-slate-500"}`}>
                {s === "completed" ? (order.fulfillment === "pickup" ? "picked up" : "delivered") : s}
              </span>
            </li>
          ))}
        </ol>
      )}

      <div className="space-y-2 rounded-2xl border border-white/10 bg-white/[0.03] p-5 text-sm">
        <div className="flex justify-between"><span className="text-slate-400">Item</span><span>{order.quantity} × {order.deal.title}</span></div>
        <div className="flex justify-between"><span className="text-slate-400">Restaurant</span><span>{order.restaurant?.name}, {order.restaurant?.area}</span></div>
        <div className="flex justify-between"><span className="text-slate-400">Subtotal</span><span>{inr(order.unitPrice * order.quantity)}</span></div>
        {order.deliveryFee > 0 && <div className="flex justify-between"><span className="text-slate-400">Delivery (mock)</span><span>{inr(order.deliveryFee)}</span></div>}
        <div className="flex justify-between font-semibold text-white"><span>Total</span><span>{inr(order.totalAmount)}</span></div>
        <div className="flex justify-between text-emerald-300"><span>You saved</span><span>{inr((order.deal.originalPrice - order.unitPrice) * order.quantity)}</span></div>
        <div className="flex justify-between text-xs text-slate-500"><span>Payment ({order.paymentMethod}, mock)</span><span>{order.paymentStatus} · {order.paymentRef}</span></div>
      </div>
      {err && <ErrorBox msg={err} />}
      {order.status === "reserved" && (
        <button className={btnGhost + " w-full"} onClick={cancel} disabled={busy}>Cancel reservation</button>
      )}
    </div>
  );
}

export default function OrderPage() {
  return (
    <Guard role="customer">
      <OrderDetail />
    </Guard>
  );
}
