import { NextResponse } from "next/server";
import { getActiveSession } from "@/lib/auth/session";
import {
  getBusinessesForUser,
  getDashboardStats,
  userCanAccessBusiness,
} from "@/lib/db/repository";
import type { StatsRange } from "@/lib/db/types";
import { createClient } from "@/lib/supabase/server";

function escapeCsv(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "";
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export async function GET(request: Request) {
  const session = await getActiveSession();
  if (!session) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const rawRange = searchParams.get("range");
  const range: StatsRange = rawRange === "7d" || rawRange === "90d" ? rawRange : "30d";

  const supabase = await createClient();
  const accessible = await getBusinessesForUser(supabase);
  const targetId = searchParams.get("businessId") || session.viewAsBusinessId || accessible[0]?.id;

  if (!targetId || !(await userCanAccessBusiness(supabase, targetId))) {
    return NextResponse.json({ error: "Forbidden." }, { status: 403 });
  }

  const stats = await getDashboardStats(supabase, targetId, range);
  if (!stats) {
    return NextResponse.json({ error: "Business not found." }, { status: 404 });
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
      escapeCsv(item.ts),
      escapeCsv(stats.business.name),
      escapeCsv(item.stars),
      escapeCsv(item.routedTo),
      escapeCsv(item.feedbackMessage),
      escapeCsv(item.contactName),
      escapeCsv(item.contactInfo),
      escapeCsv(item.feedbackStatus),
    ].join(",")
  );

  const csv = [header, ...rows].join("\n");
  const slug = stats.business.name.toLowerCase().replace(/[^a-z0-9]+/g, "-");

  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="reviewdesk-${slug}-${range}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
