import { NextResponse } from "next/server";
import { getActiveSession } from "@/lib/auth/session";
import { createBusiness, listAdminBusinessOverviews } from "@/lib/db/repository";
import type { BusinessMode } from "@/lib/db/types";
import {
  buildGoogleReviewUrlFromPlaceId,
  checkGoogleUrlReachable,
  parseAndNormalizeGoogleReviewInput,
} from "@/lib/google/places";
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
      placeId?: string | null;
      reviewUrl?: string | null;
      reviewInput?: string | null;
      feedbackEmail?: string | null;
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

    let placeId = body.placeId?.trim() || null;
    let reviewUrl = body.reviewUrl?.trim() || null;

    const rawInput = body.reviewInput !== undefined ? body.reviewInput : reviewUrl || placeId;
    if (rawInput) {
      const normalized = parseAndNormalizeGoogleReviewInput(rawInput);
      if (normalized.error) {
        return NextResponse.json({ error: normalized.error }, { status: 400 });
      }
      placeId = normalized.placeId ?? placeId;
      reviewUrl = normalized.reviewUrl ?? (placeId ? buildGoogleReviewUrlFromPlaceId(placeId) : null);
    }

    const warning = reviewUrl ? await checkGoogleUrlReachable(reviewUrl) : null;

    const supabase = await createClient();
    const business = await createBusiness(supabase, {
      name,
      brandColor: body.brandColor,
      lowRatingThreshold: threshold,
      mode: body.mode === "direct" ? "direct" : "rate_first",
      placeId,
      reviewUrl,
      useExternalReviewUrl: Boolean(reviewUrl || placeId),
      feedbackEmail: body.feedbackEmail,
    });

    return NextResponse.json({ business, warning }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to create business." }, { status: 400 });
  }
}
