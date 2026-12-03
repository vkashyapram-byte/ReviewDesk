import Link from "next/link";
import { LoginForm } from "@/components/login-form";
import { getDemoProfileSummaries } from "@/lib/db/repository";

export const dynamic = "force-dynamic";

export default function LoginPage() {
  const demoProfiles = getDemoProfileSummaries();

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
            Sign in to ReviewDesk
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Powered by Supabase Auth — pick a demo account below or sign in with credentials.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <LoginForm demoProfiles={demoProfiles} />
        </div>

        <p className="text-center text-xs text-slate-500">
          <Link href="/" className="underline underline-offset-4 hover:text-slate-900">
            Back to Demo Home
          </Link>
        </p>
      </div>
    </main>
  );
}
