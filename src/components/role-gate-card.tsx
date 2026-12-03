"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Lock } from "lucide-react";
import { useState } from "react";

interface RoleGateCardProps {
  requiredRole: "admin" | "client";
  title: string;
  description: string;
}

export function RoleGateCard({
  requiredRole,
  title,
  description,
}: RoleGateCardProps) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  async function enterAsDemo() {
    setBusy(true);
    try {
      await fetch("/api/auth/switch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ role: requiredRole }),
      });
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-md py-16">
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xs">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-700">
          <Lock className="h-5 w-5" />
        </div>
        <h1 className="mt-4 text-xl font-bold text-slate-900">{title}</h1>
        <p className="mt-2 text-sm text-slate-600">{description}</p>
        <div className="mt-6 flex flex-col gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={enterAsDemo}
            className="w-full rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60"
          >
            {busy
              ? "Switching..."
              : `Continue as Demo ${requiredRole === "admin" ? "Admin" : "Client"}`}
          </button>
          <Link
            href="/login"
            className="w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Go to Sign-in Page
          </Link>
        </div>
      </div>
    </div>
  );
}
