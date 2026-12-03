import { ClientDashboard } from "@/components/client-dashboard";
import { DevRoleBanner } from "@/components/dev-role-banner";
import { RoleGateCard } from "@/components/role-gate-card";
import { getActiveSession } from "@/lib/auth/session";
import { getBusinessesForUser, getDashboardStats } from "@/lib/db/repository";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const session = await getActiveSession();

  if (!session) {
    return (
      <div className="min-h-screen bg-slate-50">
        <DevRoleBanner profile={null} />
        <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
          <RoleGateCard
            requiredRole="client"
            title="Sign in to view Client Dashboard"
            description="Sign in as Demo Client or Demo Admin to inspect scans, all 1–5★ ratings, and private feedback."
          />
        </main>
      </div>
    );
  }

  const supabase = await createClient();
  const businesses = await getBusinessesForUser(supabase);
  const initialBusinessId =
    session.viewAsBusinessId && businesses.some((b) => b.id === session.viewAsBusinessId)
      ? session.viewAsBusinessId
      : businesses[0]?.id;

  const initialStats = initialBusinessId
    ? await getDashboardStats(supabase, initialBusinessId, "30d")
    : null;

  return (
    <div className="min-h-screen bg-slate-50">
      <DevRoleBanner
        profile={session.profile}
        viewAsBusinessId={session.viewAsBusinessId}
      />

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        {!initialStats ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
            <h1 className="text-lg font-semibold text-slate-900">No businesses assigned</h1>
            <p className="mt-1 text-sm text-slate-500">
              Create a business in the Admin Console first to view its dashboard.
            </p>
          </div>
        ) : (
          <ClientDashboard businesses={businesses} initialStats={initialStats} />
        )}
      </main>
    </div>
  );
}
