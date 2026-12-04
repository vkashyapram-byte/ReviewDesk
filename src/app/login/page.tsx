import Link from "next/link";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/login-form";
import { getActiveSession } from "@/lib/auth/session";
import { resolvePostAuthPath, sanitizeText } from "@/lib/security";
import { getSupabaseEnv } from "@/lib/supabase/config";

export const dynamic = "force-dynamic";

async function checkGoogleProviderEnabled(): Promise<boolean> {
  try {
    const { url, key } = getSupabaseEnv();
    const res = await fetch(`${url}/auth/v1/settings`, {
      headers: { apikey: key },
      cache: "no-store",
      signal: AbortSignal.timeout(2500),
    });
    if (!res.ok) return true;
    const data = (await res.json()) as { external?: { google?: boolean } };
    return Boolean(data.external?.google);
  } catch {
    return true;
  }
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const [session, query, googleEnabled] = await Promise.all([
    getActiveSession(),
    searchParams,
    checkGoogleProviderEnabled(),
  ]);

  if (session) {
    redirect(resolvePostAuthPath(session.profile.role, query.next));
  }

  const initialError = query.error ? sanitizeText(query.error, 200) : undefined;

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <Link href="/" className="inline-flex items-center gap-2 font-semibold text-slate-900">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-base font-bold text-white">
              R
            </span>
            <span className="text-xl">ReviewDesk</span>
          </Link>
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-slate-900">
            ReviewDesk Portal
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Sign in with your Admin credentials, Client account, or Google.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <LoginForm
            nextPath={query.next}
            initialError={initialError}
            googleEnabled={googleEnabled}
          />
        </div>

        <p className="text-center text-xs text-slate-500">
          <Link href="/" className="underline underline-offset-4 hover:text-slate-900">
            Back to Home
          </Link>
        </p>
      </div>
    </main>
  );
}
