import { cookies } from "next/headers";
import { getProfileById } from "@/lib/db/repository";
import type { Profile } from "@/lib/db/types";
import { createClient } from "@/lib/supabase/server";

export const VIEW_AS_COOKIE_NAME = "reviewdesk_view_as";

export interface ActiveSession {
  profile: Profile;
  viewAsBusinessId: string | null;
}

export async function getActiveSession(): Promise<ActiveSession | null> {
  const supabase = await createClient();
  const { data: claimsData, error } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;
  if (error || !userId) return null;

  const profile = await getProfileById(supabase, userId);
  if (!profile) return null;

  const cookieStore = await cookies();
  const viewAs =
    profile.role === "admin"
      ? cookieStore.get(VIEW_AS_COOKIE_NAME)?.value || null
      : null;

  return {
    profile,
    viewAsBusinessId: viewAs,
  };
}
