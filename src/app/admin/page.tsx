import Link from "next/link";
import { redirect } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { AdminConsole } from "@/components/admin-console";
import { AppHeader } from "@/components/app-header";
import { getActiveSession } from "@/lib/auth/session";
import { listAdminBusinessOverviews } from "@/lib/db/repository";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const session = await getActiveSession();
  if (!session) {
    redirect("/login?next=/admin");
  }

  if (session.profile.role !== "admin") {
    return (
      <div className="min-h-screen bg-slate-50">
        <AppHeader profile={session.profile} />
        <main className="mx-auto max-w-md px-4 py-16">
          <div className="rounded-2xl border border-red-200 bg-white p-8 text-center shadow-xs">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600">
              <ShieldAlert className="h-6 w-6" />
            </div>
            <h1 className="mt-4 text-xl font-bold text-slate-900">Access Denied</h1>
            <p className="mt-2 text-sm text-slate-600">
              Your account (<strong>{session.profile.email}</strong>) has role{" "}
              <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">client</code> and
              cannot access the Admin Console.
            </p>
            <Link
              href="/dashboard"
              className="mt-6 inline-block w-full rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800"
            >
              Go to Client Dashboard
            </Link>
          </div>
        </main>
      </div>
    );
  }

  const overviews = await listAdminBusinessOverviews(await createClient());

  return (
    <div className="min-h-screen bg-slate-50">
      <AppHeader profile={session.profile} />

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        <AdminConsole initialOverviews={overviews} />
      </main>
    </div>
  );
}
