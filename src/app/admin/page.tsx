import { AdminConsole } from "@/components/admin-console";
import { DevRoleBanner } from "@/components/dev-role-banner";
import { RoleGateCard } from "@/components/role-gate-card";
import { getActiveSession } from "@/lib/auth/session";
import { listAdminBusinessOverviews } from "@/lib/db/repository";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const session = await getActiveSession();
  const isAdmin = session?.profile.role === "admin";
  const overviews = isAdmin
    ? await listAdminBusinessOverviews(await createClient())
    : [];

  return (
    <div className="min-h-screen bg-slate-50">
      <DevRoleBanner
        profile={session?.profile ?? null}
        viewAsBusinessId={session?.viewAsBusinessId}
      />

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        {!isAdmin ? (
          <RoleGateCard
            requiredRole="admin"
            title="Admin access required"
            description="Sign in as the Demo Admin to manage businesses, review links, and download QR codes."
          />
        ) : (
          <AdminConsole initialOverviews={overviews} />
        )}
      </main>
    </div>
  );
}
