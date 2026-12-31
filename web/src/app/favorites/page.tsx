"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, type Restaurant } from "@/lib/api";
import Guard from "@/components/Guard";
import { ErrorBox, Spinner } from "@/components/ui";

function Favs() {
  const [list, setList] = useState<Restaurant[] | null>(null);
  const [err, setErr] = useState("");
  useEffect(() => {
    api<{ restaurants: Restaurant[] }>("/favorites").then((r) => setList(r.restaurants)).catch((e) => setErr(e.message));
  }, []);

  const [actionErr, setActionErr] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  async function remove(id: string) {
    setActionErr("");
    setBusyId(id);
    try {
      await api(`/favorites/${id}`, { method: "DELETE" });
      setList((l) => l?.filter((r) => r.id !== id) ?? null);
    } catch (e) {
      setActionErr(`Couldn't remove favorite: ${(e as Error).message}`);
    } finally {
      setBusyId(null);
    }
  }

  if (err) return <ErrorBox msg={err} />;
  if (!list) return <Spinner />;
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold text-white">Favorite spots</h1>
      {actionErr && <ErrorBox msg={actionErr} />}
      {list.length === 0 && <p className="text-slate-500">No favorites yet. Tap ♡ on a restaurant page.</p>}
      <div className="grid gap-4 sm:grid-cols-2">
        {list.map((r) => (
          <div key={r.id} className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/[0.03] p-5">
            <Link href={`/restaurants/${r.id}`} className="group">
              <p className="font-semibold text-white group-hover:text-amber-300">{r.name}</p>
              <p className="text-sm text-slate-400">{r.cuisine} · {r.area}, {r.city} · closes {r.closingTime}</p>
            </Link>
            <button onClick={() => remove(r.id)} disabled={busyId === r.id} className="text-sm text-rose-300 hover:text-rose-200 disabled:opacity-50">
              {busyId === r.id ? "Removing…" : "Remove"}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

export default function FavoritesPage() {
  return (
    <Guard role="customer">
      <Favs />
    </Guard>
  );
}
