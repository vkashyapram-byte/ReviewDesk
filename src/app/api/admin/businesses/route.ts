import { NextResponse } from "next/server";
import { getActiveSession } from "@/lib/auth/session";
import { createBusiness, listAdminBusinessOverviews } from "@/lib/db/repository";
import type { BusinessMode } from "@/lib/db/types";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  const session = await getActiveSession();
  if (!session || session.profile.role !== "admin") {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }
  const supabase = await createClient();
  const businesses = await listAdminBusinessOverviews(supabase);
  return NextResponse.json({ businesses });
}

export async function POST(request: Request) {
  const session = await getActiveSession();
  if (!session || session.profile.role !== "admin") {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  try {
    const body = (await request.json()) as {
      name?: string;
      brandColor?: string;
      lowRatingThreshold?: number;
      mode?: BusinessMode;
      reviewUrl?: string;
      useExternalReviewUrl?: boolean;
      feedbackEmail?: string;
    };

    const name = body.name?.trim() ?? "";
    if (name.length < 2) {
      return NextResponse.json(
        { error: "Business name must be at least 2 characters." },
        { status: 400 }
      );
    }

    const threshold =
      body.lowRatingThreshold !== undefined ? Number(body.lowRatingThreshold) : 2;
    if (!Number.isInteger(threshold) || threshold < 1 || threshold > 5) {
      return NextResponse.json(
        { error: "Low-rating threshold must be between 1 and 5." },
        { status: 400 }
      );
    }

    const supabase = await createClient();
    const business = await createBusiness(supabase, {
      name,
      brandColor: body.brandColor,
      lowRatingThreshold: threshold,
      mode: body.mode === "direct" ? "direct" : "rate_first",
      reviewUrl: body.reviewUrl,
      useExternalReviewUrl: Boolean(body.useExternalReviewUrl),
      feedbackEmail: body.feedbackEmail,
    });

    return NextResponse.json({ business }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to create business." }, { status: 400 });
  }
}
