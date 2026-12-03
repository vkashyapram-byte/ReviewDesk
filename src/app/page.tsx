import Link from "next/link";
import { ArrowRight, BarChart3, LogIn, QrCode, ShieldCheck, Star } from "lucide-react";
import { AppHeader } from "@/components/app-header";
import { getActiveSession } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const session = await getActiveSession();
  const profile = session?.profile ?? null;

  return (
    <div className="min-h-screen bg-slate-50">
      <AppHeader profile={profile} />

      <main className="mx-auto max-w-6xl space-y-8 px-4 py-12 sm:px-6">
        <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs sm:p-10">
          <div className="max-w-3xl space-y-4">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
              QR & NFC Customer Review Routing
            </span>
            <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
              ReviewDesk
            </h1>
            <p className="text-base text-slate-600">
              Collect Google reviews in two taps from a single shared QR code or NFC link. Low
              ratings route directly to private manager feedback while positive ratings route
              straight to Google, with every rating tracked in your dashboard.
            </p>

            <div className="flex flex-wrap gap-3 pt-2">
              {profile?.role === "admin" ? (
                <Link
                  href="/admin"
                  className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800"
                >
                  <ShieldCheck className="h-4 w-4" />
                  Open Admin Console
                  <ArrowRight className="h-4 w-4" />
                </Link>
              ) : null}

              {profile ? (
                <Link
                  href="/dashboard"
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-50"
                >
                  <BarChart3 className="h-4 w-4" />
                  Open Dashboard
                </Link>
              ) : (
                <Link
                  href="/login"
                  className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800"
                >
                  <LogIn className="h-4 w-4" />
                  Sign In
                  <ArrowRight className="h-4 w-4" />
                </Link>
              )}
            </div>
          </div>
        </section>

        <section className="grid gap-6 md:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <QrCode className="h-5 w-5 text-slate-700" />
            <h2 className="mt-3 text-base font-semibold text-slate-900">
              Unified QR & NFC Links
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Generate customizable PNG, SVG, and printable table-tent cards backed by permanent
              short links.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <Star className="h-5 w-5 text-amber-500" />
            <h2 className="mt-3 text-base font-semibold text-slate-900">
              Google Business Integration
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Search businesses via Google Places or connect any Place ID / review link to route
              positive ratings straight to Google.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <BarChart3 className="h-5 w-5 text-emerald-600" />
            <h2 className="mt-3 text-base font-semibold text-slate-900">
              Role-Isolated Dashboards
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Clients view analytics, ratings, and feedback for their assigned business only,
              enforced with Supabase Auth & Row-Level Security.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
