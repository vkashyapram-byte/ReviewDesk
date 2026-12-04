"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

interface LoginFormProps {
  nextPath?: string;
  initialError?: string;
  googleEnabled?: boolean;
}

type AuthMode = "signin" | "signup";

export function LoginForm({ nextPath, initialError, googleEnabled = true }: LoginFormProps) {
  const router = useRouter();
  const [mode, setMode] = useState<AuthMode>("signin");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState<string | null>(initialError ?? null);
  const [notice, setNotice] = useState<string | null>(null);

  const safeNext =
    nextPath &&
    nextPath.startsWith("/") &&
    !nextPath.startsWith("//") &&
    !nextPath.includes("://")
      ? nextPath
      : undefined;

  async function submitCredentials(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setNotice(null);

    try {
      if (mode === "signin") {
        const res = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email, password, next: safeNext }),
        });
        const data = (await res.json()) as { redirectTo?: string; error?: string };
        if (!res.ok) {
          setError(data.error ?? "Invalid email or password.");
          setLoading(false);
          return;
        }
        router.push(data.redirectTo || "/dashboard");
        router.refresh();
        return;
      }

      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password, next: safeNext }),
      });
      const data = (await res.json()) as {
        redirectTo?: string;
        requiresEmailVerification?: boolean;
        message?: string;
        error?: string;
      };

      if (!res.ok) {
        setError(data.error ?? "Could not create account.");
        setLoading(false);
        return;
      }

      if (data.requiresEmailVerification) {
        setNotice(
          data.message ??
            "Account created. Check your email to confirm your address before signing in."
        );
        setMode("signin");
        setPassword("");
        setLoading(false);
        return;
      }

      router.push(data.redirectTo || "/dashboard");
      router.refresh();
    } catch {
      setError("Network error while contacting authentication service.");
      setLoading(false);
    }
  }

  async function continueWithGoogle() {
    if (!googleEnabled) {
      setError(
        "Google sign-in is not enabled in Supabase yet. Turn it on under Supabase Dashboard → Authentication → Providers → Google, or sign in with email & password below."
      );
      return;
    }

    setGoogleLoading(true);
    setError(null);
    setNotice(null);

    try {
      const supabase = createClient();
      const redirectUrl = new URL("/auth/callback", window.location.origin);
      if (safeNext) {
        redirectUrl.searchParams.set("next", safeNext);
      }

      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: redirectUrl.toString(),
        },
      });

      if (oauthError) {
        setError(oauthError.message || "Google sign-in is currently unavailable.");
        setGoogleLoading(false);
      }
    } catch {
      setError("Could not start Google authentication.");
      setGoogleLoading(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 rounded-xl bg-slate-100 p-1 text-xs font-semibold">
        <button
          type="button"
          onClick={() => {
            setMode("signin");
            setError(null);
            setNotice(null);
          }}
          className={`rounded-lg py-2 transition ${
            mode === "signin"
              ? "bg-white text-slate-900 shadow-xs"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          Sign in
        </button>
        <button
          type="button"
          onClick={() => {
            setMode("signup");
            setError(null);
            setNotice(null);
          }}
          className={`rounded-lg py-2 transition ${
            mode === "signup"
              ? "bg-white text-slate-900 shadow-xs"
              : "text-slate-600 hover:text-slate-900"
          }`}
        >
          Client sign up
        </button>
      </div>

      <button
        type="button"
        onClick={continueWithGoogle}
        disabled={loading || googleLoading}
        className="flex w-full items-center justify-center gap-2.5 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-50 disabled:opacity-60"
      >
        <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
          <path
            fill="#4285F4"
            d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
          />
          <path
            fill="#34A853"
            d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.37 24 12 24Z"
          />
          <path
            fill="#FBBC05"
            d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
          />
          <path
            fill="#EA4335"
            d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.37 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
          />
        </svg>
        {googleLoading ? "Redirecting to Google..." : "Continue with Google"}
      </button>

      <div className="relative flex items-center">
        <div className="grow border-t border-slate-200" />
        <span className="mx-3 text-[11px] font-medium uppercase tracking-wider text-slate-400">
          Or with email
        </span>
        <div className="grow border-t border-slate-200" />
      </div>

      <form onSubmit={submitCredentials} className="space-y-4">
        {mode === "signup" ? (
          <div>
            <label htmlFor="name" className="block text-xs font-medium text-slate-700">
              Full name
            </label>
            <input
              id="name"
              type="text"
              required
              maxLength={80}
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Alex Rivera"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
            />
          </div>
        ) : null}

        <div>
          <label htmlFor="email" className="block text-xs font-medium text-slate-700">
            Email
          </label>
          <input
            id="email"
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@business.com"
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
            minLength={mode === "signup" ? 8 : 1}
            maxLength={128}
            autoComplete={mode === "signup" ? "new-password" : "current-password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder={mode === "signup" ? "At least 8 characters" : "••••••••"}
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
          />
        </div>

        {notice ? (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
            {notice}
          </div>
        ) : null}

        {error ? (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            {error}
          </div>
        ) : null}

        <button
          type="submit"
          disabled={loading || googleLoading}
          className="w-full rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60"
        >
          {loading
            ? mode === "signup"
              ? "Creating account..."
              : "Signing in..."
            : mode === "signup"
              ? "Create Client account"
              : "Sign in"}
        </button>

        {mode === "signup" ? (
          <p className="text-[11px] leading-relaxed text-slate-500">
            Creates a standard Client portal account. If an Admin invited your email to a business,
            your dashboard links automatically.
          </p>
        ) : null}
      </form>
    </div>
  );
}
