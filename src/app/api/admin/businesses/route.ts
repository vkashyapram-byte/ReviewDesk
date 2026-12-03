import { NextResponse } from "next/server";
import { getActiveSession } from "@/lib/auth/session";
import { createBusiness, listAdminBusinessOverviews } from "@/lib/db/repository";
import type { BusinessMode } from "@/lib/db/types";
import {
  buildGoogleReviewUrlFromPlaceId,
  checkGoogleUrlReachable,
  parseAndNormalizeGoogleReviewInput,
} from "@/lib/google/places";
import {
  applyApiNoStoreHeaders,
  sanitizeHexColor,
  sanitizeText,
  verifySameOrigin,
} from "@/lib/security";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  const session = await getActiveSession();
  if (!session || session.profile.role !== "admin") {
    return applyApiNoStoreHeaders(
      NextResponse.json({ error: "Admin access required." }, { status: 403 })
    );
  }
  const supabase = await createClient();
  const businesses = await listAdminBusinessOverviews(supabase);
  return applyApiNoStoreHeaders(NextResponse.json({ businesses }));
}

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return applyApiNoStoreHeaders(
      NextResponse.json({ error: "Cross-origin requests are not permitted." }, { status: 403 })
    );
  }

  const session = await getActiveSession();
  if (!session || session.profile.role !== "admin") {
    return applyApiNoStoreHeaders(
      NextResponse.json({ error: "Admin access required." }, { status: 403 })
    );
  }

  try {
    const body = (await request.json()) as {
      name?: unknown;
      brandColor?: unknown;
      lowRatingThreshold?: number;
      mode?: BusinessMode;
      placeId?: unknown;
      reviewUrl?: unknown;
      reviewInput?: unknown;
      feedbackEmail?: unknown;
    };

    const name = sanitizeText(body.name, 120);
    if (name.length < 2) {
      return applyApiNoStoreHeaders(
        NextResponse.json(
          { error: "Business name must be at least 2 characters." },
          { status: 400 }
        )
      );
    }

    const threshold =
      body.lowRatingThreshold !== undefined ? Number(body.lowRatingThreshold) : 2;
    if (!Number.isInteger(threshold) || threshold < 1 || threshold > 5) {
      return applyApiNoStoreHeaders(
        NextResponse.json(
          { error: "Low-rating threshold must be between 1 and 5." },
          { status: 400 }
        )
      );
    }

    let placeId = sanitizeText(body.placeId, 200) || null;
    let reviewUrl = sanitizeText(body.reviewUrl, 500) || null;

    const rawInput =
      body.reviewInput !== undefined ? sanitizeText(body.reviewInput, 500) : reviewUrl || placeId;
    if (rawInput) {
      const normalized = parseAndNormalizeGoogleReviewInput(rawInput);
      if (normalized.error) {
        return applyApiNoStoreHeaders(NextResponse.json({ error: normalized.error }, { status: 400 }));
      }
      placeId = normalized.placeId ?? placeId;
      reviewUrl =
        normalized.reviewUrl ?? (placeId ? buildGoogleReviewUrlFromPlaceId(placeId) : null);
    }

    const warning = reviewUrl ? await checkGoogleUrlReachable(reviewUrl) : null;

    const supabase = await createClient();
    const business = await createBusiness(supabase, {
      name,
      brandColor: sanitizeHexColor(body.brandColor),
      lowRatingThreshold: threshold,
      mode: body.mode === "direct" ? "direct" : "rate_first",
      placeId,
      reviewUrl,
      useExternalReviewUrl: Boolean(reviewUrl || placeId),
      feedbackEmail: sanitizeText(body.feedbackEmail, 254) || null,
    });

    return applyApiNoStoreHeaders(NextResponse.json({ business, warning }, { status: 201 }));
  } catch {
    return applyApiNoStoreHeaders(
      NextResponse.json({ error: "Failed to create business." }, { status: 400 })
    );
  }
}
