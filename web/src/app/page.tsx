"use client";

import { useCallback, useEffect, useState } from "react";
import { api, type Deal } from "@/lib/api";
import { DealCard, ErrorBox, inputCls, Spinner } from "@/components/ui";

interface Loc { city: string; areas: string[] }

export default function BrowsePage() {
  const [locs, setLocs] = useState<Loc[]>([]);
  const [city, setCity] = useState("");
  const [area, setArea] = useState("");
  const [vegOnly, setVegOnly] = useState(false);
  const [maxPrice, setMaxPrice] = useState("");
  const [sort, setSort] = useState("discount");
  const [q, setQ] = useState("");
  const [deals, setDeals] = useState<Deal[] | null>(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    api<{ cities: Loc[] }>("/meta/locations").then((r) => setLocs(r.cities)).catch(() => {});
  }, []);

  const load = useCallback(() => {
    const p = new URLSearchParams();
    if (city) p.set("city", city);
    if (area) p.set("area", area);
    if (vegOnly) p.set("vegOnly", "true");
    if (maxPrice) p.set("maxPrice", maxPrice);
    if (q.trim()) p.set("q", q.trim());
    p.set("sort", sort);
    api<{ deals: Deal[] }>(`/deals?${p}`)
      .then((r) => {
        setDeals(r.deals);
        setErr("");
      })
      .catch((e) => setErr(e.message));
  }, [city, area, vegOnly, maxPrice, sort, q]);

  useEffect(() => {
    const t = setTimeout(load, 200);
    return () => clearTimeout(t);
  }, [load]);

  const areas = locs.find((l) => l.city === city)?.areas ?? [];
  const live = deals?.filter((d) => d.status === "live") ?? [];
  const upcoming = deals?.filter((d) => d.status === "upcoming") ?? [];

  return (
    <div className="space-y-8">
      <section className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-indigo-950/80 via-[#0b0f24] to-violet-950/70 p-8 sm:p-12">
        <div className="absolute -right-10 -top-16 h-56 w-56 rounded-full bg-amber-200 opacity-90 shadow-[0_0_120px_40px_rgba(252,211,77,0.35)]" />
        <div className="absolute -right-2 -top-24 h-56 w-56 rounded-full bg-[#0d1130]" />
        <p className="text-sm font-medium uppercase tracking-[0.2em] text-amber-300/80">After 9pm, every night</p>
        <h1 className="mt-3 max-w-xl text-4xl font-bold leading-tight text-white sm:text-5xl">
          Tonight&apos;s leftovers, <span className="text-amber-300">up to 70% off.</span>
        </h1>
        <p className="mt-4 max-w-lg text-slate-300">
          Restaurants near you list unsold food before closing. Reserve it, pick it up (or get it delivered), and keep good
          food out of the bin.
        </p>
      </section>

      <section className="grid gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-4 sm:grid-cols-2 lg:grid-cols-6">
        <input className={`${inputCls} lg:col-span-2`} placeholder="Search biryani, croissant, cafe..." value={q} onChange={(e) => setQ(e.target.value)} />
        <select className={inputCls} value={city} onChange={(e) => { setCity(e.target.value); setArea(""); }}>
          <option value="">All cities</option>
          {locs.map((l) => (
            <option key={l.city} value={l.city}>{l.city}</option>
          ))}
        </select>
        <select className={inputCls} value={area} onChange={(e) => setArea(e.target.value)} disabled={!city}>
          <option value="">{city ? "All areas" : "Pick a city first"}</option>
          {areas.map((a) => (
            <option key={a} value={a}>{a}</option>
          ))}
        </select>
        <select className={inputCls} value={maxPrice} onChange={(e) => setMaxPrice(e.target.value)}>
          <option value="">Any price</option>
          {[75, 100, 150, 200].map((p) => (
            <option key={p} value={p}>Under ₹{p}</option>
          ))}
        </select>
        <select className={inputCls} value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="discount">Biggest discount</option>
          <option value="price">Price: low to high</option>
          <option value="price_desc">Price: high to low</option>
          <option value="ending">Ending soonest</option>
        </select>
        <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-300 lg:col-span-6">
          <input type="checkbox" checked={vegOnly} onChange={(e) => setVegOnly(e.target.checked)} className="h-4 w-4 accent-emerald-400" />
          Veg only
        </label>
      </section>

      {err && <ErrorBox msg="We couldn't load tonight's deals right now. Please check your connection and try again in a moment." />}
      {!deals && !err && <Spinner />}

      {deals && (
        <>
          <section>
            <h2 className="mb-4 flex items-center gap-2 text-xl font-semibold text-white">
              <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" /> Live now
              <span className="text-sm font-normal text-slate-500">({live.length})</span>
            </h2>
            {live.length === 0 ? (
              <p className="text-slate-500">No live deals match your filters. Check upcoming drops below.</p>
            ) : (
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {live.map((d) => <DealCard key={d.id} deal={d} />)}
              </div>
            )}
          </section>
          {upcoming.length > 0 && (
            <section>
              <h2 className="mb-4 text-xl font-semibold text-white">
                Dropping later tonight <span className="text-sm font-normal text-slate-500">({upcoming.length})</span>
              </h2>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {upcoming.map((d) => <DealCard key={d.id} deal={d} onLive={load} />)}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
