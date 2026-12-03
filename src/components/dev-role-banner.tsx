"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LayoutDashboard, LogOut, QrCode, ShieldCheck, Store } from "lucide-react";
import { useState } from "react";
import type { Profile } from "@/lib/db/types";
import { cn } from "@/lib/utils";

interface DevRoleBannerProps {
  profile: Profile | null;
  viewAsBusinessId?: string | null;
}

export function DevRoleBanner({ profile, viewAsBusinessId }: DevRoleBannerProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function switchRole(role: "admin" | "client") {
    setBusy(true);
    try {
      await fetch("/api/auth/switch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role }),
      });
      const dest = role === "admin" ? "/admin" : "/dashboard";
      router.push(dest);
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function clearViewAs() {
    setBusy(true);
    try {
      await fetch("/api/auth/switch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ viewAsBusinessId: null }),
      });
      router.push("/admin");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleLogout() {
    setBusy(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-6">
          <Link href="/" className="flex items-center gap-2 font-semibold text-slate-900">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-sm font-bold text-white">
              R
            </span>
            <span>ReviewDesk</span>
            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-800">
              Local Demo
            </span>
          </Link>

          <nav className="hidden items-center gap-1 text-sm md:flex">
            <Link
              href="/admin"
              className={cn(
                "flex items-center gap-1.5 rounded-md px-3 py-1.5 font-medium transition",
                pathname.startsWith("/admin")
                  ? "bg-slate-900 text-white"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              )}
            >
              <ShieldCheck className="h-4 w-4" />
              Admin
            </Link>
            <Link
              href="/dashboard"
              className={cn(
                "flex items-center gap-1.5 rounded-md px-3 py-1.5 font-medium transition",
                pathname.startsWith("/dashboard")
                  ? "bg-slate-900 text-white"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              )}
            >
              <LayoutDashboard className="h-4 w-4" />
              Client Dashboard
            </Link>
            <Link
              href="/r/sg"
              className="flex items-center gap-1.5 rounded-md px-3 py-1.5 font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
            >
              <QrCode className="h-4 w-4" />
              Test Scan (/r/sg)
            </Link>
          </nav>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          {viewAsBusinessId && profile?.role === "admin" ? (
            <button
              type="button"
              disabled={busy}
              onClick={clearViewAs}
              className="rounded-md bg-indigo-50 px-2.5 py-1.5 font-medium text-indigo-700 ring-1 ring-indigo-200 transition hover:bg-indigo-100"
            >
              Viewing as Client · Exit to Admin
            </button>
          ) : null}

          {profile ? (
            <span className="inline-flex items-center gap-1.5 rounded-md bg-slate-100 px-2.5 py-1.5 text-slate-700">
              <Store className="h-3.5 w-3.5 text-slate-500" />
              <span className="font-medium">{profile.name}</span>
              <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-slate-600">
                {profile.role}
              </span>
            </span>
          ) : (
            <Link
              href="/login"
              className="rounded-md border border-slate-200 px-2.5 py-1.5 font-medium text-slate-700 hover:bg-slate-100"
            >
              Sign in
            </Link>
          )}

          <div className="flex items-center rounded-md border border-slate-200 bg-slate-50 p-0.5">
            <button
              type="button"
              disabled={busy}
              onClick={() => switchRole("admin")}
              className={cn(
                "rounded px-2 py-1 font-medium transition",
                profile?.role === "admin"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              )}
            >
              Admin View
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => switchRole("client")}
              className={cn(
                "rounded px-2 py-1 font-medium transition",
                profile?.role === "client"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              )}
            >
              Client View
            </button>
          </div>

          {profile ? (
            <button
              type="button"
              disabled={busy}
              onClick={handleLogout}
              title="Sign out"
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2 py-1.5 text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
            >
              <LogOut className="h-3.5 w-3.5" />
            </button>
          ) : null}
        </div>
      </div>
    </header>
  );
}
