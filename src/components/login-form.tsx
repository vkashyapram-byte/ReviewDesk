"use client";

import { useRouter } from "next/navigation";
import { ShieldCheck, Store } from "lucide-react";
import { useState } from "react";
import type { Profile } from "@/lib/db/types";

interface LoginFormProps {
  demoProfiles: Profile[];
}

export function LoginForm({ demoProfiles }: LoginFormProps) {
  const router = useRouter();
  const [email, setEmail] = useState("admin@reviewdesk.local");
  const [password, setPassword] = useState("admin123");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submitCredentials(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = (await res.json()) as { redirectTo?: string; error?: string };
      if (!res.ok) {
        setError(data.error ?? "Login failed.");
        setLoading(false);
        return;
      }
      router.push(data.redirectTo || "/dashboard");
      router.refresh();
    } catch {
      setError("Network error while signing in.");
      setLoading(false);
    }
  }

  async function quickLogin(profileId: string) {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ demoProfileId: profileId }),
      });
      const data = (await res.json()) as { redirectTo?: string; error?: string };
      if (!res.ok) {
        setError(data.error ?? "Quick sign-in failed.");
        setLoading(false);
        return;
      }
      router.push(data.redirectTo || "/dashboard");
      router.refresh();
    } catch {
      setError("Network error during quick sign-in.");
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          1-Click Local Demo Sign-In
        </p>
        <div className="grid gap-2">
          {demoProfiles.map((p) => (
            <button
              key={p.id}
              type="button"
              disabled={loading}
              onClick={() => quickLogin(p.id)}
              className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-left transition hover:border-slate-300 hover:bg-slate-100 disabled:opacity-60"
            >
              <div className="flex items-center gap-2.5">
                {p.role === "admin" ? (
                  <ShieldCheck className="h-4 w-4 text-slate-700" />
                ) : (
                  <Store className="h-4 w-4 text-teal-700" />
                )}
                <div>
                  <div className="text-sm font-medium text-slate-900">{p.name}</div>
                  <div className="text-xs text-slate-500">{p.email}</div>
                </div>
              </div>
              <span className="rounded-md bg-white px-2 py-0.5 text-[11px] font-semibold uppercase text-slate-700 ring-1 ring-slate-200">
                {p.role}
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className="relative">
        <div className="absolute inset-0 flex items-center">
          <span className="w-full border-t border-slate-200" />
        </div>
        <div className="relative flex justify-center text-xs uppercase">
          <span className="bg-white px-2 text-slate-400">or sign in with password</span>
        </div>
      </div>

      <form onSubmit={submitCredentials} className="space-y-3.5">
        <div>
          <label htmlFor="email" className="block text-xs font-medium text-slate-700">
            Email
          </label>
          <input
            id="email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
          />
        </div>
        <div>
          <label htmlFor="password" className="block text-xs font-medium text-slate-700">
            Password
          </label>
          <input
            id="password"
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
          />
          <p className="mt-1 text-[11px] text-slate-400">
            Demo passwords: <code>admin123</code> (Admin) · <code>client123</code> (Client)
          </p>
        </div>

        {error ? (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            {error}
          </div>
        ) : null}

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60"
        >
          {loading ? "Signing in..." : "Sign in"}
        </button>
      </form>
    </div>
  );
}
