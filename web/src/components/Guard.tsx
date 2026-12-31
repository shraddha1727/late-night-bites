"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { Role } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { Spinner } from "./ui";

export default function Guard({ role, children }: { role: Role; children: React.ReactNode }) {
  const { user, ready } = useAuth();
  const pathname = usePathname();
  if (!ready) return <Spinner />;
  if (!user || user.role !== role)
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-white/10 bg-white/[0.03] p-8 text-center">
        <p className="text-slate-300">
          {user ? `This page is for ${role} accounts.` : "Please log in to continue."}
        </p>
        <Link
          href={`/login?next=${encodeURIComponent(pathname + (typeof window !== "undefined" ? window.location.search : ""))}`}
          className="mt-4 inline-block text-amber-300"
        >
          {user ? `Log in with a ${role} account →` : "Go to login →"}
        </Link>
      </div>
    );
  return <>{children}</>;
}
