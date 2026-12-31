"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { api, inr, timeOf, type Deal, type Order } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { btnGhost, btnPrimary, Countdown, DealImage, DealStatusPill, ErrorBox, inputCls, Spinner, VegDot } from "@/components/ui";

const DELIVERY_FEE = 40; // MOCK flat fee, mirrors backend

export default function DealPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const [deal, setDeal] = useState<Deal | null>(null);
  const [err, setErr] = useState("");
  const [qty, setQty] = useState(1);
  const [fulfillment, setFulfillment] = useState<"pickup" | "delivery">("pickup");
  const [address, setAddress] = useState("");
  const [payment, setPayment] = useState("upi");
  const [busy, setBusy] = useState(false);
  const [formErr, setFormErr] = useState("");

  const load = useCallback(() => {
    api<{ deal: Deal }>(`/deals/${id}`).then((r) => setDeal(r.deal)).catch((e) => setErr(e.message));
  }, [id]);
  useEffect(load, [load]);

  if (err) return <ErrorBox msg={err} />;
  if (!deal) return <Spinner />;

  const r = deal.restaurant!;
  const total = deal.discountedPrice * qty + (fulfillment === "delivery" ? DELIVERY_FEE : 0);
  const maxQty = Math.min(10, deal.quantityAvailable);

  async function reserve() {
    setFormErr("");
    if (!user) return router.push(`/login?next=/deals/${id}`);
    setBusy(true);
    try {
      const res = await api<{ order: Order }>("/orders", {
        method: "POST",
        body: {
          dealId: deal!.id,
          quantity: qty,
          fulfillment,
          deliveryAddress: fulfillment === "delivery" ? address : undefined,
          paymentMethod: payment,
        },
      });
      router.push(`/orders/${res.order.id}`);
    } catch (e) {
      setFormErr((e as Error).message);
      load();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[1.4fr_1fr]">
      <div className="space-y-5">
        <DealImage deal={deal} className="h-72 rounded-3xl" />
        <div className="flex items-start justify-between gap-3">
          <div>
            <h1 className="text-3xl font-bold text-white">{deal.title}</h1>
            <Link href={`/restaurants/${r.id}`} className="mt-1 inline-block text-slate-300 hover:text-amber-300">
              {r.name} · {r.area}, {r.city} →
            </Link>
          </div>
          <span className="mt-2 flex items-center gap-2 text-sm text-slate-400">
            <VegDot veg={deal.isVeg} /> {deal.isVeg ? "Veg" : "Non-veg"}
          </span>
        </div>
        <DealStatusPill deal={deal} onLive={load} />
        <p className="text-slate-300">{deal.description}</p>
        <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
          {[
            ["Pickup window", `${timeOf(deal.windowStart)} – ${timeOf(deal.windowEnd)}`],
            ["Closes at", r.closingTime],
            ["Cuisine", r.cuisine],
            ["Left", `${deal.quantityAvailable} of ${deal.quantityTotal}`],
          ].map(([k, v]) => (
            <div key={k} className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
              <dt className="text-slate-500">{k}</dt>
              <dd className="mt-0.5 font-medium text-white">{v}</dd>
            </div>
          ))}
        </dl>
        {r.address && <p className="text-sm text-slate-500">Pickup at: {r.address}, {r.area}</p>}
      </div>

      <aside className="h-fit space-y-5 rounded-3xl border border-white/10 bg-white/[0.04] p-6 lg:sticky lg:top-24">
        <div>
          <span className="text-3xl font-bold text-amber-300">{inr(deal.discountedPrice)}</span>{" "}
          <span className="text-slate-500 line-through">{inr(deal.originalPrice)}</span>{" "}
          <span className="ml-1 rounded-md bg-amber-300/15 px-1.5 py-0.5 text-sm font-semibold text-amber-200">
            {deal.discountPct}% off
          </span>
        </div>

        {deal.status === "upcoming" ? (
          <div className="rounded-2xl border border-violet-400/30 bg-violet-500/10 p-5 text-center">
            <p className="text-sm text-violet-200">Deal goes live at {timeOf(deal.windowStart)}</p>
            <p className="mt-2 text-4xl font-bold text-white">
              <Countdown to={deal.windowStart} onDone={load} />
            </p>
            <p className="mt-2 text-xs text-slate-400">Reservations open automatically when the timer hits zero.</p>
          </div>
        ) : deal.status !== "live" ? (
          <ErrorBox msg="This deal is no longer available." />
        ) : user?.role === "restaurant" ? (
          <p className="text-sm text-slate-400">You&apos;re logged in as a restaurant partner. Log in as a customer to reserve.</p>
        ) : (
          <>
            <div className="flex items-center justify-between">
              <span className="text-sm text-slate-300">Quantity</span>
              <div className="flex items-center gap-3">
                <button className={btnGhost + " !px-3 !py-1"} onClick={() => setQty(Math.max(1, qty - 1))}>−</button>
                <span className="w-6 text-center font-semibold">{qty}</span>
                <button className={btnGhost + " !px-3 !py-1"} onClick={() => setQty(Math.min(maxQty, qty + 1))}>+</button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {(["pickup", "delivery"] as const).map((f) => (
                <button
                  key={f}
                  onClick={() => setFulfillment(f)}
                  className={`rounded-xl border px-3 py-2.5 text-sm capitalize transition ${
                    fulfillment === f ? "border-amber-300 bg-amber-300/10 text-amber-200" : "border-white/10 text-slate-300 hover:bg-white/5"
                  }`}
                >
                  {f === "pickup" ? "Self pickup" : `Delivery (+${inr(DELIVERY_FEE)})`}
                </button>
              ))}
            </div>
            {fulfillment === "delivery" && (
              <textarea className={inputCls} rows={2} placeholder="Delivery address" value={address} onChange={(e) => setAddress(e.target.value)} />
            )}
            <div>
              <p className="mb-2 text-sm text-slate-300">Pay with (mock)</p>
              <select className={inputCls} value={payment} onChange={(e) => setPayment(e.target.value)}>
                <option value="upi">UPI</option>
                <option value="card">Card</option>
                <option value="wallet">Wallet</option>
              </select>
            </div>
            <div className="flex justify-between border-t border-white/10 pt-4 text-sm">
              <span className="text-slate-400">Total</span>
              <span className="text-lg font-bold text-white">{inr(total)}</span>
            </div>
            {formErr && <ErrorBox msg={formErr} />}
            <button className={btnPrimary + " w-full"} disabled={busy} onClick={reserve}>
              {busy ? "Reserving..." : user ? `Pay ${inr(total)} & reserve` : "Log in to reserve"}
            </button>
            <p className="text-center text-xs text-slate-500">Mock payment, no money moves. You&apos;ll get a pickup code.</p>
          </>
        )}
      </aside>
    </div>
  );
}
