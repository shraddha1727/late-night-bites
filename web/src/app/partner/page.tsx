"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { api, inr, timeOf, type Order, type OrderStatus, type Restaurant, type Stats } from "@/lib/api";
import Guard from "@/components/Guard";
import { btnGhost, btnPrimary, ErrorBox, OrderStatusBadge, Spinner } from "@/components/ui";

const tabs: (OrderStatus | "all")[] = ["reserved", "ready", "completed", "cancelled", "all"];

function Dashboard() {
  const [restaurant, setRestaurant] = useState<Restaurant | null | undefined>(undefined);
  const [stats, setStats] = useState<Stats | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [tab, setTab] = useState<(typeof tabs)[number]>("reserved");
  const [err, setErr] = useState("");
  const [codes, setCodes] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    try {
      const r = await api<{ restaurant: Restaurant | null }>("/partner/restaurant");
      setRestaurant(r.restaurant);
      if (!r.restaurant) return;
      const [s, o] = await Promise.all([
        api<Stats>("/partner/stats"),
        api<{ orders: Order[] }>("/partner/orders"),
      ]);
      setStats(s);
      setOrders(o.orders);
    } catch (e) {
      setErr((e as Error).message);
    }
  }, []);

  useEffect(() => {
    load();
    const t = setInterval(load, 15000);
    return () => clearInterval(t);
  }, [load]);

  async function setStatus(o: Order, status: OrderStatus) {
    setErr("");
    try {
      await api(`/partner/orders/${o.id}/status`, {
        method: "PATCH",
        body: { status, ...(status === "completed" && codes[o.id] ? { pickupCode: codes[o.id] } : {}) },
      });
      load();
    } catch (e) {
      setErr((e as Error).message);
    }
  }

  if (restaurant === undefined) return <Spinner />;
  if (restaurant === null)
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-white/10 bg-white/[0.03] p-8 text-center">
        <p className="text-slate-300">Set up your restaurant profile to start listing late-night deals.</p>
        <Link href="/partner/profile" className={btnPrimary + " mt-5"}>Create profile</Link>
      </div>
    );

  const shown = tab === "all" ? orders : orders.filter((o) => o.status === tab);
  const statCards = stats
    ? [
        { label: "Food saved (completed)", value: `${stats.foodSavedKg} kg`, sub: `≈ ${stats.co2SavedKg} kg CO₂e avoided` },
        {
          label: "Revenue (completed)",
          value: inr(stats.revenue),
          sub: `${stats.mealsSaved} portions handed over` + (stats.pending ? ` · ${inr(stats.pending.revenue)} pending in ${stats.pending.orders} open orders` : ""),
        },
        { label: "Customers saved (completed)", value: inr(stats.customerSavings), sub: "vs. menu price" },
        { label: "Active deals", value: String(stats.activeDeals), sub: `${stats.orders.reserved ?? 0} to prepare · ${stats.orders.ready ?? 0} ready` },
      ]
    : [];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm uppercase tracking-widest text-amber-300/80">Partner dashboard</p>
          <h1 className="text-3xl font-bold text-white">{restaurant.name}</h1>
          <p className="text-slate-400">{restaurant.area}, {restaurant.city} · closes {restaurant.closingTime}</p>
        </div>
        <Link href="/partner/deals" className={btnPrimary}>+ List a deal</Link>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {statCards.map((s) => (
          <div key={s.label} className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
            <p className="text-sm text-slate-400">{s.label}</p>
            <p className="mt-1 text-2xl font-bold text-white">{s.value}</p>
            <p className="mt-1 text-xs text-slate-500">{s.sub}</p>
          </div>
        ))}
      </div>

      <section className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="mr-3 text-xl font-semibold text-white">Orders</h2>
          {tabs.map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`rounded-full px-3 py-1 text-sm capitalize ${tab === t ? "bg-amber-300 text-slate-900" : "bg-white/5 text-slate-300 hover:bg-white/10"}`}
            >
              {t} {t !== "all" && `(${orders.filter((o) => o.status === t).length})`}
            </button>
          ))}
        </div>
        {err && <ErrorBox msg={err} />}
        {shown.length === 0 && <p className="text-slate-500">No {tab === "all" ? "" : tab} orders.</p>}
        {shown.map((o) => (
          <div key={o.id} className="flex flex-wrap items-center gap-4 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
            <div className="min-w-[220px] flex-1">
              <p className="font-semibold text-white">{o.quantity} × {o.deal.title}</p>
              <p className="text-sm text-slate-400">
                {o.user?.name} · {o.fulfillment === "delivery" ? `Delivery to ${o.deliveryAddress}` : "Pickup"} · {timeOf(o.createdAt)}
              </p>
            </div>
            <span className="font-mono tracking-widest text-amber-200">{o.pickupCode}</span>
            <span className="text-sm text-slate-300">{inr(o.totalAmount)}</span>
            <OrderStatusBadge status={o.status} />
            <div className="flex items-center gap-2">
              {o.status === "reserved" && (
                <button className={btnPrimary + " !py-1.5"} onClick={() => setStatus(o, "ready")}>Mark ready</button>
              )}
              {o.status === "ready" && (
                <>
                  <input
                    placeholder="Code (optional)"
                    value={codes[o.id] ?? ""}
                    onChange={(e) => setCodes({ ...codes, [o.id]: e.target.value.toUpperCase() })}
                    className="w-32 rounded-lg border border-white/10 bg-white/5 px-2 py-1.5 font-mono text-sm uppercase text-white outline-none"
                  />
                  <button className={btnPrimary + " !py-1.5"} onClick={() => setStatus(o, "completed")}>
                    {o.fulfillment === "pickup" ? "Picked up" : "Delivered"}
                  </button>
                </>
              )}
              {(o.status === "reserved" || o.status === "ready") && (
                <button className={btnGhost + " !py-1.5"} onClick={() => setStatus(o, "cancelled")}>Cancel</button>
              )}
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}

export default function PartnerPage() {
  return (
    <Guard role="restaurant">
      <Dashboard />
    </Guard>
  );
}
