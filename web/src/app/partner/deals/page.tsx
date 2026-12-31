"use client";

import { useCallback, useEffect, useState } from "react";
import { api, inr, timeOf, type Deal } from "@/lib/api";
import Guard from "@/components/Guard";
import { btnGhost, btnPrimary, DealStatusPill, ErrorBox, inputCls, Spinner, VegDot } from "@/components/ui";

// ISO <-> <input type="datetime-local"> value (local time)
const toLocalInput = (d: Date) => {
  const off = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - off).toISOString().slice(0, 16);
};
/**
 * Default window: tonight 21:30-23:00. If that has already started (late at night), start at the
 * next half hour from now and run for 90 minutes, so the default is never in the past.
 */
function defaultWindow(): [Date, Date] {
  const now = new Date();
  const start = new Date(now);
  start.setHours(21, 30, 0, 0);
  if (start.getTime() <= now.getTime()) {
    start.setTime(now.getTime());
    start.setSeconds(0, 0);
    start.setMinutes(start.getMinutes() < 30 ? 30 : 60); // next :30 or :00
  }
  const end = new Date(start.getTime() + 90 * 60000);
  return [start, end];
}

type Form = {
  title: string; isSurpriseBag: boolean; description: string; originalPrice: string; discountedPrice: string;
  quantityTotal: string; isVeg: boolean; estWeightKg: string; windowStart: string; windowEnd: string; imageUrl: string;
};
const blank = (): Form => {
  const [ws, we] = defaultWindow();
  return {
  title: "", isSurpriseBag: false, description: "", originalPrice: "", discountedPrice: "", quantityTotal: "5",
  isVeg: true, estWeightKg: "0.4", windowStart: toLocalInput(ws), windowEnd: toLocalInput(we), imageUrl: "",
  };
};

function DealsManager() {
  const [deals, setDeals] = useState<Deal[] | null>(null);
  const [form, setForm] = useState<Form>(blank);
  const [editing, setEditing] = useState<string | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    api<{ deals: Deal[] }>("/partner/deals").then((r) => setDeals(r.deals)).catch((e) => setErr(e.message));
  }, []);
  useEffect(load, [load]);

  function edit(d: Deal) {
    setEditing(d.id);
    setForm({
      title: d.title, isSurpriseBag: d.isSurpriseBag, description: d.description,
      originalPrice: String(d.originalPrice), discountedPrice: String(d.discountedPrice),
      quantityTotal: String(d.quantityTotal), isVeg: d.isVeg, estWeightKg: String(d.estWeightKg),
      windowStart: toLocalInput(new Date(d.windowStart)), windowEnd: toLocalInput(new Date(d.windowEnd)), imageUrl: d.imageUrl,
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    setBusy(true);
    const body = {
      title: form.title, isSurpriseBag: form.isSurpriseBag, description: form.description,
      originalPrice: Number(form.originalPrice), discountedPrice: Number(form.discountedPrice),
      quantityTotal: Number(form.quantityTotal), isVeg: form.isVeg, estWeightKg: Number(form.estWeightKg),
      windowStart: new Date(form.windowStart).toISOString(), windowEnd: new Date(form.windowEnd).toISOString(),
      imageUrl: form.imageUrl,
    };
    try {
      if (editing) await api(`/partner/deals/${editing}`, { method: "PATCH", body });
      else await api("/partner/deals", { method: "POST", body });
      setEditing(null);
      setForm(blank());
      load();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function toggleActive(d: Deal) {
    try {
      if (d.active) await api(`/partner/deals/${d.id}/deactivate`, { method: "POST" });
      else await api(`/partner/deals/${d.id}`, { method: "PATCH", body: { active: true } });
      load();
    } catch (e) {
      setErr((e as Error).message);
    }
  }

  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm({ ...form, [k]: v });
  const pct =
    Number(form.originalPrice) > 0 && Number(form.discountedPrice) > 0
      ? Math.round((1 - Number(form.discountedPrice) / Number(form.originalPrice)) * 100)
      : null;

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_1.2fr]">
      <form onSubmit={submit} className="h-fit space-y-4 rounded-3xl border border-white/10 bg-white/[0.04] p-6 lg:sticky lg:top-24">
        <h1 className="text-xl font-bold text-white">{editing ? "Edit deal" : "List tonight's surplus"}</h1>
        <div className="grid grid-cols-2 gap-2">
          {[false, true].map((bag) => (
            <button
              type="button"
              key={String(bag)}
              onClick={() => setForm({ ...form, isSurpriseBag: bag, title: bag && !form.title ? "Surprise bag" : form.title })}
              className={`rounded-xl border px-3 py-2 text-sm ${form.isSurpriseBag === bag ? "border-amber-300 bg-amber-300/10 text-amber-200" : "border-white/10 text-slate-300"}`}
            >
              {bag ? "Surprise bag" : "Specific item"}
            </button>
          ))}
        </div>
        <input className={inputCls} placeholder="Item name" value={form.title} onChange={(e) => set("title", e.target.value)} required />
        <textarea className={inputCls} rows={2} placeholder="Description" value={form.description} onChange={(e) => set("description", e.target.value)} />
        <div className="grid grid-cols-3 gap-3">
          <label className="space-y-1 text-xs text-slate-400">Original ₹<input className={inputCls} type="number" min={1} value={form.originalPrice} onChange={(e) => set("originalPrice", e.target.value)} required /></label>
          <label className="space-y-1 text-xs text-slate-400">Deal price ₹<input className={inputCls} type="number" min={1} value={form.discountedPrice} onChange={(e) => set("discountedPrice", e.target.value)} required /></label>
          <label className="space-y-1 text-xs text-slate-400">Quantity<input className={inputCls} type="number" min={1} value={form.quantityTotal} onChange={(e) => set("quantityTotal", e.target.value)} required /></label>
        </div>
        {pct !== null && <p className="text-sm text-amber-200">{pct}% off</p>}
        <div className="grid grid-cols-2 gap-3">
          <label className="space-y-1 text-xs text-slate-400">Window start<input className={inputCls} type="datetime-local" value={form.windowStart} onChange={(e) => set("windowStart", e.target.value)} required /></label>
          <label className="space-y-1 text-xs text-slate-400">Window end<input className={inputCls} type="datetime-local" value={form.windowEnd} onChange={(e) => set("windowEnd", e.target.value)} required /></label>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <label className="space-y-1 text-xs text-slate-400">Est. kg per portion<input className={inputCls} type="number" step="0.05" min={0.05} value={form.estWeightKg} onChange={(e) => set("estWeightKg", e.target.value)} /></label>
          <label className="flex items-end gap-2 pb-3 text-sm text-slate-300">
            <input type="checkbox" checked={form.isVeg} onChange={(e) => set("isVeg", e.target.checked)} className="h-4 w-4 accent-emerald-400" /> Vegetarian
          </label>
        </div>
        <input className={inputCls} type="url" placeholder="Image URL (optional)" value={form.imageUrl} onChange={(e) => set("imageUrl", e.target.value)} />
        {err && <ErrorBox msg={err} />}
        <div className="flex gap-2">
          <button className={btnPrimary + " flex-1"} disabled={busy}>{editing ? "Save changes" : "Publish deal"}</button>
          {editing && <button type="button" className={btnGhost} onClick={() => { setEditing(null); setForm(blank()); }}>Cancel</button>}
        </div>
      </form>

      <section className="space-y-3">
        <h2 className="text-xl font-semibold text-white">Your deals</h2>
        {!deals ? <Spinner /> : deals.length === 0 ? <p className="text-slate-500">No deals yet.</p> : null}
        {deals?.map((d) => (
          <div key={d.id} className={`space-y-2 rounded-2xl border border-white/10 bg-white/[0.03] p-4 ${!d.active ? "opacity-60" : ""}`}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="flex items-center gap-2 font-semibold text-white"><VegDot veg={d.isVeg} /> {d.title}</p>
                <p className="text-sm text-slate-400">
                  {inr(d.discountedPrice)} <span className="line-through">{inr(d.originalPrice)}</span> · {d.quantityAvailable}/{d.quantityTotal} left ·{" "}
                  {timeOf(d.windowStart)}–{timeOf(d.windowEnd)} {new Date(d.windowStart).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
                </p>
              </div>
              <span className="text-sm font-bold text-amber-300">-{d.discountPct}%</span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <DealStatusPill deal={d} onLive={load} />
              <div className="flex gap-2">
                <button className={btnGhost + " !px-3 !py-1 text-xs"} onClick={() => edit(d)}>Edit</button>
                <button className={btnGhost + " !px-3 !py-1 text-xs"} onClick={() => toggleActive(d)}>{d.active ? "Deactivate" : "Reactivate"}</button>
              </div>
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}

export default function PartnerDealsPage() {
  return (
    <Guard role="restaurant">
      <DealsManager />
    </Guard>
  );
}
