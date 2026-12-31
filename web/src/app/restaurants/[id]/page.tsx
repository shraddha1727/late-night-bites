"use client";

import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { api, type Deal, type Restaurant } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { DealCard, ErrorBox, Spinner } from "@/components/ui";

export default function RestaurantPage() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const [data, setData] = useState<{ restaurant: Restaurant; deals: Deal[] } | null>(null);
  const [fav, setFav] = useState(false);
  const [err, setErr] = useState("");

  const load = useCallback(() => {
    api<{ restaurant: Restaurant; deals: Deal[] }>(`/restaurants/${id}`).then(setData).catch((e) => setErr(e.message));
  }, [id]);
  useEffect(load, [load]);

  useEffect(() => {
    if (user?.role !== "customer") return;
    api<{ ids: string[] }>("/favorites").then((r) => setFav(r.ids.includes(id))).catch(() => {});
  }, [user, id]);

  const [favBusy, setFavBusy] = useState(false);
  const [favErr, setFavErr] = useState("");
  async function toggleFav() {
    if (favBusy) return;
    setFavErr("");
    setFavBusy(true);
    try {
      await api(`/favorites/${id}`, { method: fav ? "DELETE" : "POST" });
      setFav(!fav);
    } catch (e) {
      setFavErr(`Couldn't update favorites: ${(e as Error).message}`);
    } finally {
      setFavBusy(false);
    }
  }

  if (err) return <ErrorBox msg={err} />;
  if (!data) return <Spinner />;
  const r = data.restaurant;

  return (
    <div className="space-y-8">
      <div className="relative overflow-hidden rounded-3xl border border-white/10">
        {r.imageUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={r.imageUrl} alt={r.name} className="absolute inset-0 h-full w-full object-cover opacity-30" />
        )}
        <div className="relative bg-gradient-to-r from-[#070a1a] via-[#070a1a]/80 to-transparent p-8">
          <p className="text-sm uppercase tracking-widest text-amber-300/80">{r.cuisine}</p>
          <h1 className="mt-2 text-4xl font-bold text-white">{r.name}</h1>
          <p className="mt-2 text-slate-300">
            {r.address && `${r.address}, `}
            {r.area}, {r.city} · Closes {r.closingTime}
          </p>
          {user?.role === "customer" && (
            <button
              onClick={toggleFav}
              disabled={favBusy}
              className={`mt-5 disabled:opacity-60 rounded-xl border px-4 py-2 text-sm font-medium transition ${
                fav ? "border-rose-400/50 bg-rose-500/15 text-rose-200" : "border-white/20 text-slate-200 hover:bg-white/10"
              }`}
            >
              {fav ? "♥ Favorited" : "♡ Add to favorites"}
            </button>
          )}
          {favErr && <p className="mt-3 text-sm text-rose-300">{favErr}</p>}
        </div>
      </div>
      <section>
        <h2 className="mb-4 text-xl font-semibold text-white">Tonight&apos;s deals</h2>
        {data.deals.length === 0 ? (
          <p className="text-slate-500">No deals listed right now. Favorite this place and check back after 9pm.</p>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {data.deals.map((d) => (
              <DealCard key={d.id} deal={{ ...d, restaurant: r }} onLive={load} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
