"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api, type Restaurant } from "@/lib/api";
import Guard from "@/components/Guard";
import { btnPrimary, ErrorBox, inputCls, Spinner } from "@/components/ui";

const empty = { name: "", area: "", city: "Mumbai", cuisine: "", address: "", closingTime: "23:00", imageUrl: "" };

function ProfileForm() {
  const router = useRouter();
  const [form, setForm] = useState(empty);
  const [loaded, setLoaded] = useState(false);
  const [isNew, setIsNew] = useState(true);
  const [err, setErr] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    api<{ restaurant: Restaurant | null }>("/partner/restaurant")
      .then((r) => {
        if (r.restaurant) {
          const { name, area, city, cuisine, address, closingTime, imageUrl } = r.restaurant;
          setForm({ name, area, city, cuisine, address, closingTime, imageUrl });
          setIsNew(false);
        }
      })
      .catch((e) => setErr(e.message))
      .finally(() => setLoaded(true));
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    setSaved(false);
    try {
      await api("/partner/restaurant", { method: "PUT", body: form });
      setSaved(true);
      if (isNew) router.push("/partner");
    } catch (e) {
      setErr((e as Error).message);
    }
  }

  if (!loaded) return <Spinner />;
  const f = (k: keyof typeof empty, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <label className="block space-y-1.5">
      <span className="text-sm text-slate-300">{label}</span>
      <input className={inputCls} value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} {...props} />
    </label>
  );

  return (
    <form onSubmit={save} className="mx-auto max-w-2xl space-y-5 rounded-3xl border border-white/10 bg-white/[0.04] p-8">
      <h1 className="text-2xl font-bold text-white">{isNew ? "Set up your restaurant" : "Restaurant profile"}</h1>
      <div className="grid gap-4 sm:grid-cols-2">
        {f("name", "Restaurant name", { required: true })}
        {f("cuisine", "Cuisine", { required: true, placeholder: "e.g. North Indian" })}
        {f("city", "City", { required: true })}
        {f("area", "Area", { required: true, placeholder: "e.g. Bandra West" })}
        {f("address", "Street address")}
        {f("closingTime", "Closing time", { type: "time", required: true })}
      </div>
      {f("imageUrl", "Cover image URL", { type: "url", placeholder: "https://..." })}
      {err && <ErrorBox msg={err} />}
      {saved && <p className="text-sm text-emerald-300">Saved.</p>}
      <button className={btnPrimary}>{isNew ? "Create profile" : "Save changes"}</button>
    </form>
  );
}

export default function ProfilePage() {
  return (
    <Guard role="restaurant">
      <ProfileForm />
    </Guard>
  );
}
