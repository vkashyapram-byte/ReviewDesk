import Link from "next/link";
import { ArrowRight, BarChart3, QrCode, ShieldCheck, Star } from "lucide-react";
import { DevRoleBanner } from "@/components/dev-role-banner";
import { getActiveSession } from "@/lib/auth/session";
import { listPublicBusinessLinks } from "@/lib/db/repository";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const [session, activeBusinesses] = await Promise.all([
    getActiveSession(),
    listPublicBusinessLinks(),
  ]);
  const firstCode = activeBusinesses[0]?.code ?? "sg";

  return (
    <div className="min-h-screen bg-slate-50">
      <DevRoleBanner
        profile={session?.profile ?? null}
        viewAsBusinessId={session?.viewAsBusinessId}
      />

      <main className="mx-auto max-w-6xl space-y-10 px-4 py-10 sm:px-6">
        <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs sm:p-10">
          <div className="max-w-3xl space-y-4">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800 ring-1 ring-emerald-200">
              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
              Supabase Postgres + Auth Connected
            </span>
            <h1 className="text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
              ReviewDesk — Fast QR & NFC Review Routing
            </h1>
            <p className="text-base text-slate-600">
              Diners scan a QR code or tap an NFC card pointing to{" "}
              <code className="rounded bg-slate-100 px-1.5 py-0.5 text-sm font-medium text-slate-800">
                /r/[code]
              </code>
              . Ratings of <strong>1–2 stars</strong> route to an internal private feedback form,
              while <strong>3–5 stars</strong> route to the Google review demo page — and{" "}
              <strong>every 1–5★ rating</strong> is logged and visible in your website dashboard.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                href={`/r/${firstCode}`}
                className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800"
              >
                <QrCode className="h-4 w-4" />
                Try Customer Scan (/r/{firstCode})
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/admin"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-50"
              >
                <ShieldCheck className="h-4 w-4" />
                Admin Console
              </Link>
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-50"
              >
                <BarChart3 className="h-4 w-4" />
                Client Dashboard
              </Link>
            </div>
          </div>
        </section>

        <section className="grid gap-6 md:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <h2 className="text-base font-semibold text-slate-900">
              Live Business Links (QR & NFC)
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Each business has one shared link for both QR and NFC. Tap a business below to
              simulate a diner scan.
            </p>
            <div className="mt-4 space-y-2.5">
              {activeBusinesses.map((biz) => (
                <Link
                  key={biz.businessId}
                  href={`/r/${biz.code}`}
                  className="flex items-center justify-between rounded-xl border border-slate-200 px-4 py-3 transition hover:border-slate-300 hover:bg-slate-50"
                >
                  <div className="flex items-center gap-3">
                    <span
                      className="h-3 w-3 shrink-0 rounded-full"
                      style={{ backgroundColor: biz.brandColor }}
                    />
                    <div>
                      <div className="text-sm font-medium text-slate-900">{biz.businessName}</div>
                      <div className="font-mono text-xs text-slate-500">/r/{biz.code}</div>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700">
                    Open <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </Link>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <h2 className="text-base font-semibold text-slate-900">Demo Accounts & Supabase Auth</h2>
            <p className="mt-1 text-sm text-slate-500">
              Backed by live Supabase Postgres, Row-Level Security, and Supabase Auth.
            </p>
            <div className="mt-4 space-y-3 text-sm">
              <div className="rounded-xl bg-slate-50 p-3.5">
                <div className="font-medium text-slate-900">Admin Console</div>
                <div className="text-xs text-slate-600">
                  <code>admin@reviewdesk.local</code> · password <code>admin123</code>
                </div>
              </div>
              <div className="rounded-xl bg-slate-50 p-3.5">
                <div className="font-medium text-slate-900">Client Owner (Spice Garden Bistro)</div>
                <div className="text-xs text-slate-600">
                  <code>owner@spicegarden.demo</code> · password <code>client123</code>
                </div>
              </div>
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-900 underline underline-offset-4"
              >
                Open Sign-in / Account Switcher <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
