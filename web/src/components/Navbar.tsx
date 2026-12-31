"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { Logo } from "./ui";

export default function Navbar() {
  const { user, logout, ready } = useAuth();
  const router = useRouter();
  const path = usePathname();

  const links =
    user?.role === "restaurant"
      ? [
          { href: "/partner", label: "Dashboard" },
          { href: "/partner/deals", label: "My deals" },
          { href: "/partner/profile", label: "Profile" },
        ]
      : [
          { href: "/", label: "Tonight's deals" },
          ...(user ? [{ href: "/orders", label: "My orders" }, { href: "/favorites", label: "Favorites" }] : []),
        ];

  return (
    <header className="sticky top-0 z-30 border-b border-white/5 bg-[#070a1a]/80 backdrop-blur">
      <nav className="mx-auto flex max-w-6xl items-center gap-6 px-4 py-3">
        <Link href={user?.role === "restaurant" ? "/partner" : "/"}>
          <Logo className="text-lg text-white" />
        </Link>
        <div className="hidden gap-1 sm:flex">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              className={`rounded-lg px-3 py-1.5 text-sm transition ${
                path === l.href ? "bg-white/10 text-white" : "text-slate-400 hover:text-white"
              }`}
            >
              {l.label}
            </Link>
          ))}
        </div>
        <div className="ml-auto flex items-center gap-3 text-sm">
          {!ready ? null : user ? (
            <>
              <span className="hidden text-slate-400 md:inline">
                {user.name} <span className="text-slate-600">·</span>{" "}
                <span className="text-amber-300/80">{user.role === "restaurant" ? "Partner" : "Customer"}</span>
              </span>
              <button
                onClick={() => {
                  logout();
                  router.push("/");
                }}
                className="rounded-lg border border-white/10 px-3 py-1.5 text-slate-300 hover:bg-white/10"
              >
                Log out
              </button>
            </>
          ) : (
            <>
              <Link href="/login" className="text-slate-300 hover:text-white">
                Log in
              </Link>
              <Link href="/signup" className="rounded-lg bg-amber-300 px-3 py-1.5 font-semibold text-slate-900 hover:bg-amber-200">
                Sign up
              </Link>
            </>
          )}
        </div>
      </nav>
      <div className="flex gap-1 overflow-x-auto px-4 pb-2 sm:hidden">
        {links.map((l) => (
          <Link key={l.href} href={l.href} className="whitespace-nowrap rounded-lg px-3 py-1 text-sm text-slate-300">
            {l.label}
          </Link>
        ))}
      </div>
    </header>
  );
}
