import { redirect } from "next/navigation";
import { AppHeader } from "@/components/app-header";
import { ClientDashboard } from "@/components/client-dashboard";
import { getActiveSession } from "@/lib/auth/session";
import { getBusinessesForUser, getDashboardStats } from "@/lib/db/repository";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ businessId?: string }>;
}) {
  const session = await getActiveSession();
  if (!session) {
    redirect("/login?next=/dashboard");
  }

  const query = await searchParams;
  const supabase = await createClient();
  const businesses = await getBusinessesForUser(supabase);

  const requestedBusinessId = query.businessId;
  const initialBusinessId =
    requestedBusinessId && businesses.some((b) => b.id === requestedBusinessId)
      ? requestedBusinessId
      : businesses[0]?.id;

  const initialStats = initialBusinessId
    ? await getDashboardStats(supabase, initialBusinessId, "30d")
    : null;

  return (
    <div className="min-h-screen bg-slate-50">
      <AppHeader profile={session.profile} />

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        {!initialStats ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
            <h1 className="text-lg font-semibold text-slate-900">No businesses assigned</h1>
            <p className="mt-1 text-sm text-slate-500">
              Contact an administrator to assign a business to your account.
            </p>
          </div>
        ) : (
          <ClientDashboard businesses={businesses} initialStats={initialStats} />
        )}
      </main>
    </div>
  );
}
