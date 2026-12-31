"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { Role } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { btnPrimary, ErrorBox, inputCls, Logo } from "./ui";

/** ?next= return path, only same-origin relative paths (no "//host" or "/\\host"). */
function safeNext(): string | null {
  if (typeof window === "undefined") return null;
  const n = new URLSearchParams(window.location.search).get("next");
  if (!n || !n.startsWith("/") || n.startsWith("//") || n.startsWith("/\\")) return null;
  return n;
}

export default function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const { login, signup } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [role, setRole] = useState<Role>("customer");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  // keep the ?next= return path when switching between login and signup
  const [nextParam, setNextParam] = useState<string | null>(null);
  useEffect(() => setNextParam(safeNext()), []);
  const withNext = (p: string) => (nextParam ? `${p}?next=${encodeURIComponent(nextParam)}` : p);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    setBusy(true);
    try {
      const u = mode === "login" ? await login(email, password) : await signup({ email, password, name, role });
      const next = safeNext();
      if (u.role === "restaurant") {
        if (mode === "signup") router.push("/partner/profile");
        else router.push(next && next.startsWith("/partner") ? next : "/partner");
      } else router.push(next && !next.startsWith("/partner") ? next : "/");
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  function fillDemo(r: Role) {
    setEmail(r === "customer" ? "customer@demo.com" : "restaurant@demo.com");
    setPassword("password123");
  }

  return (
    <div className="mx-auto max-w-md rounded-3xl border border-white/10 bg-white/[0.04] p-8">
      <Logo className="text-xl text-white" />
      <h1 className="mt-6 text-2xl font-bold text-white">{mode === "login" ? "Welcome back, night owl" : "Join Moonbite"}</h1>
      <form onSubmit={submit} className="mt-6 space-y-4">
        {mode === "signup" && (
          <>
            <div className="grid grid-cols-2 gap-2">
              {(["customer", "restaurant"] as const).map((r) => (
                <button
                  type="button"
                  key={r}
                  onClick={() => setRole(r)}
                  className={`rounded-xl border px-3 py-2.5 text-sm transition ${
                    role === r ? "border-amber-300 bg-amber-300/10 text-amber-200" : "border-white/10 text-slate-300"
                  }`}
                >
                  {r === "customer" ? "I want food" : "I run a restaurant"}
                </button>
              ))}
            </div>
            <input className={inputCls} placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} required />
          </>
        )}
        <input className={inputCls} type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required />
        <input className={inputCls} type="password" placeholder="Password (min 6 chars)" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6} />
        {err && <ErrorBox msg={err} />}
        <button className={btnPrimary + " w-full"} disabled={busy}>
          {busy ? "Please wait..." : mode === "login" ? "Log in" : "Create account"}
        </button>
      </form>
      {mode === "login" ? (
        <>
          <div className="mt-5 flex gap-2 text-xs">
            <button onClick={() => fillDemo("customer")} className="flex-1 rounded-lg border border-white/10 py-2 text-slate-300 hover:bg-white/5">
              Use demo customer
            </button>
            <button onClick={() => fillDemo("restaurant")} className="flex-1 rounded-lg border border-white/10 py-2 text-slate-300 hover:bg-white/5">
              Use demo restaurant
            </button>
          </div>
          <p className="mt-5 text-center text-sm text-slate-400">
            New here? <Link href={withNext("/signup")} className="text-amber-300">Create an account</Link>
          </p>
        </>
      ) : (
        <p className="mt-5 text-center text-sm text-slate-400">
          Already have an account? <Link href={withNext("/login")} className="text-amber-300">Log in</Link>
        </p>
      )}
    </div>
  );
}
