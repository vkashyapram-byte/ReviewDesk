import { getProfileById } from "@/lib/db/repository";
import type { Profile } from "@/lib/db/types";
import { createClient } from "@/lib/supabase/server";

export interface ActiveSession {
  profile: Profile;
}

export async function getActiveSession(): Promise<ActiveSession | null> {
  const supabase = await createClient();
  const { data: claimsData, error } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;
  if (error || !userId) return null;

  const profile = await getProfileById(supabase, userId);
  if (!profile) return null;

  return { profile };
}
