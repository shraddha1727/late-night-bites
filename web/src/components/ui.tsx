"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { inr, timeOf, type Deal, type OrderStatus } from "@/lib/api";

export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 font-semibold tracking-tight ${className}`}>
      <span className="relative inline-block h-7 w-7 rounded-full bg-amber-300 shadow-[0_0_24px_rgba(252,211,77,0.55)]">
        <span className="absolute -right-1 -top-1 h-6 w-6 rounded-full bg-[#0b0f24]" />
      </span>
      <span>
        Moon<span className="text-amber-300">bite</span>
      </span>
    </span>
  );
}

export function VegDot({ veg }: { veg: boolean }) {
  return (
    <span
      title={veg ? "Veg" : "Non-veg"}
      className={`inline-flex h-4 w-4 items-center justify-center rounded-sm border ${veg ? "border-emerald-400" : "border-rose-400"}`}
    >
      <span className={`h-2 w-2 rounded-full ${veg ? "bg-emerald-400" : "bg-rose-400"}`} />
    </span>
  );
}

function fmtDuration(totalSec: number) {
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

/**
 * Live countdown to an ISO time. Calls onDone when it reaches zero, then keeps calling it every
 * 5 s while still mounted (e.g. the server clock is behind and still reports "upcoming").
 */
export function Countdown({ to, onDone, prefix = "" }: { to: string; onDone?: () => void; prefix?: string }) {
  const target = new Date(to).getTime();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const left = Math.max(0, Math.round((target - now) / 1000));
  const done = left === 0;
  useEffect(() => {
    if (!done || !onDone) return;
    onDone();
    let tries = 0;
    const t = setInterval(() => {
      if (++tries > 60) return clearInterval(t); // give up after ~5 min
      onDone();
    }, 5000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [done]);
  return (
    <span className="font-mono tabular-nums">
      {prefix}
      {done ? "starting…" : fmtDuration(left)}
    </span>
  );
}

export function DealStatusPill({ deal, onLive }: { deal: Deal; onLive?: () => void }) {
  if (deal.status === "live")
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/15 px-2.5 py-1 text-xs font-medium text-emerald-300">
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" /> Live till {timeOf(deal.windowEnd)}
      </span>
    );
  if (deal.status === "upcoming")
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-violet-400/15 px-2.5 py-1 text-xs font-medium text-violet-200">
        Goes live at {timeOf(deal.windowStart)} · <Countdown to={deal.windowStart} onDone={onLive} />
      </span>
    );
  const label = { ended: "Window ended", sold_out: "Sold out", inactive: "Inactive" }[deal.status];
  return <span className="rounded-full bg-white/10 px-2.5 py-1 text-xs text-slate-300">{label}</span>;
}

const gradients = [
  "from-indigo-600 via-violet-700 to-fuchsia-800",
  "from-sky-700 via-indigo-800 to-violet-900",
  "from-amber-600 via-rose-700 to-purple-900",
  "from-teal-600 via-cyan-800 to-indigo-900",
];

export function DealImage({ deal, className = "" }: { deal: Deal; className?: string }) {
  const [broken, setBroken] = useState(false);
  const g = gradients[deal.title.length % gradients.length];
  return (
    <div className={`relative overflow-hidden bg-gradient-to-br ${g} ${className}`}>
      {deal.imageUrl && !broken && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={deal.imageUrl}
          alt={deal.title}
          onError={() => setBroken(true)}
          className="h-full w-full object-cover opacity-70 mix-blend-luminosity"
        />
      )}
      <div className="absolute inset-0 bg-gradient-to-t from-[#070a1a] via-[#070a1a]/30 to-transparent" />
      {deal.isSurpriseBag && (
        <span className="absolute left-3 top-3 rounded-full bg-amber-300 px-2.5 py-1 text-xs font-semibold text-slate-900">
          Surprise bag
        </span>
      )}
      <span className="absolute right-3 top-3 rounded-full bg-[#070a1a]/80 px-2.5 py-1 text-sm font-bold text-amber-300 ring-1 ring-amber-300/40">
        -{deal.discountPct}%
      </span>
    </div>
  );
}

export function DealCard({ deal, onLive }: { deal: Deal; onLive?: () => void }) {
  return (
    <Link
      href={`/deals/${deal.id}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-white/[0.03] transition hover:-translate-y-0.5 hover:border-amber-300/40 hover:shadow-[0_10px_40px_-10px_rgba(252,211,77,0.25)]"
    >
      <DealImage deal={deal} className="h-40" />
      <div className="flex flex-1 flex-col gap-2 p-4">
        <div className="flex items-start justify-between gap-2">
          <h3 className="font-semibold leading-snug text-white">{deal.title}</h3>
          <VegDot veg={deal.isVeg} />
        </div>
        {deal.restaurant && (
          <p className="text-sm text-slate-400">
            {deal.restaurant.name} · {deal.restaurant.area}, {deal.restaurant.city}
          </p>
        )}
        <div className="mt-auto flex items-end justify-between pt-2">
          <div>
            <span className="text-xl font-bold text-amber-300">{inr(deal.discountedPrice)}</span>{" "}
            <span className="text-sm text-slate-500 line-through">{inr(deal.originalPrice)}</span>
          </div>
          <span className="text-xs text-slate-400">{deal.quantityAvailable} left</span>
        </div>
        <DealStatusPill deal={deal} onLive={onLive} />
      </div>
    </Link>
  );
}

const orderColors: Record<OrderStatus, string> = {
  reserved: "bg-sky-400/15 text-sky-200",
  ready: "bg-amber-300/15 text-amber-200",
  completed: "bg-emerald-400/15 text-emerald-200",
  cancelled: "bg-rose-400/15 text-rose-200",
};

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  return <span className={`rounded-full px-2.5 py-1 text-xs font-medium capitalize ${orderColors[status]}`}>{status}</span>;
}

export function Spinner() {
  return <div className="mx-auto my-16 h-8 w-8 animate-spin rounded-full border-2 border-amber-300 border-t-transparent" />;
}

export function ErrorBox({ msg }: { msg: string }) {
  return <div className="rounded-xl border border-rose-400/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">{msg}</div>;
}

export const inputCls =
  "w-full rounded-xl border border-white/10 bg-white/5 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 outline-none focus:border-amber-300/60 focus:ring-2 focus:ring-amber-300/20";
export const btnPrimary =
  "inline-flex items-center justify-center rounded-xl bg-amber-300 px-4 py-2.5 text-sm font-semibold text-slate-900 transition hover:bg-amber-200 disabled:cursor-not-allowed disabled:opacity-50";
export const btnGhost =
  "inline-flex items-center justify-center rounded-xl border border-white/15 px-4 py-2.5 text-sm font-medium text-slate-200 transition hover:bg-white/10 disabled:opacity-50";
