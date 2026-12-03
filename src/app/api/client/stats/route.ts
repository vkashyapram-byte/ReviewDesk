import { NextResponse } from "next/server";
import { getActiveSession } from "@/lib/auth/session";
import {
  getBusinessesForUser,
  getDashboardStats,
  userCanAccessBusiness,
} from "@/lib/db/repository";
import type { StatsRange } from "@/lib/db/types";
import { createClient } from "@/lib/supabase/server";

function normalizeRange(value: string | null): StatsRange {
  if (value === "7d" || value === "90d") return value;
  return "30d";
}

export async function GET(request: Request) {
  const session = await getActiveSession();
  if (!session) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const range = normalizeRange(searchParams.get("range"));
  const requestedId = searchParams.get("businessId") || session.viewAsBusinessId;

  const supabase = await createClient();
  const accessible = await getBusinessesForUser(supabase);
  const targetId = requestedId || accessible[0]?.id;

  if (!targetId) {
    return NextResponse.json({ error: "No businesses assigned." }, { status: 404 });
  }
  if (!(await userCanAccessBusiness(supabase, targetId))) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  const stats = await getDashboardStats(supabase, targetId, range);
  if (!stats) {
    return NextResponse.json({ error: "Business not found." }, { status: 404 });
  }

  return NextResponse.json({ stats });
}
