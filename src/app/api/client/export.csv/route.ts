import { NextResponse } from "next/server";
import { getActiveSession } from "@/lib/auth/session";
import {
  getBusinessesForUser,
  getDashboardStats,
  userCanAccessBusiness,
} from "@/lib/db/repository";
import type { StatsRange } from "@/lib/db/types";
import { applyApiNoStoreHeaders, escapeCsvCell } from "@/lib/security";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const session = await getActiveSession();
  if (!session) {
    return applyApiNoStoreHeaders(
      NextResponse.json({ error: "Authentication required." }, { status: 401 })
    );
  }

  const { searchParams } = new URL(request.url);
  const rawRange = searchParams.get("range");
  const range: StatsRange = rawRange === "7d" || rawRange === "90d" ? rawRange : "30d";

  const supabase = await createClient();
  const accessible = await getBusinessesForUser(supabase);
  const targetId = searchParams.get("businessId") || accessible[0]?.id;

  if (!targetId || !(await userCanAccessBusiness(supabase, targetId))) {
    return applyApiNoStoreHeaders(NextResponse.json({ error: "Forbidden." }, { status: 403 }));
  }

  const stats = await getDashboardStats(supabase, targetId, range);
  if (!stats) {
    return applyApiNoStoreHeaders(
      NextResponse.json({ error: "Business not found." }, { status: 404 })
    );
  }

  const header = [
    "Timestamp",
    "Business",
    "Stars",
    "Routed To",
    "Feedback Message",
    "Contact Name",
    "Contact Info",
    "Feedback Status",
  ].join(",");

  const rows = stats.ratingsFeed.map((item) =>
    [
      escapeCsvCell(item.ts),
      escapeCsvCell(stats.business.name),
      escapeCsvCell(item.stars),
      escapeCsvCell(item.routedTo),
      escapeCsvCell(item.feedbackMessage),
      escapeCsvCell(item.contactName),
      escapeCsvCell(item.contactInfo),
      escapeCsvCell(item.feedbackStatus),
    ].join(",")
  );

  const csv = [header, ...rows].join("\n");
  const slug =
    stats.business.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || "business";

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="reviewdesk-${slug}-${range}.csv"`,
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
