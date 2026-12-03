import { NextResponse } from "next/server";
import { getActiveSession } from "@/lib/auth/session";
import { updateBusiness } from "@/lib/db/repository";
import type { BusinessMode, BusinessStatus } from "@/lib/db/types";
import {
  buildGoogleReviewUrlFromPlaceId,
  checkGoogleUrlReachable,
  parseAndNormalizeGoogleReviewInput,
} from "@/lib/google/places";
import { createClient } from "@/lib/supabase/server";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getActiveSession();
  if (!session || session.profile.role !== "admin") {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  const { id } = await context.params;

  try {
    const body = (await request.json()) as Partial<{
      name: string;
      brandColor: string;
      lowRatingThreshold: number;
      mode: BusinessMode;
      placeId: string | null;
      reviewUrl: string | null;
      reviewInput: string | null;
      feedbackEmail: string | null;
      status: BusinessStatus;
    }>;

    if (body.lowRatingThreshold !== undefined) {
      const n = Number(body.lowRatingThreshold);
      if (!Number.isInteger(n) || n < 1 || n > 5) {
        return NextResponse.json(
          { error: "Low-rating threshold must be between 1 and 5." },
          { status: 400 }
        );
      }
      body.lowRatingThreshold = n;
    }

    let warning: string | null = null;
    if (body.reviewInput !== undefined || body.reviewUrl !== undefined || body.placeId !== undefined) {
      const rawInput =
        body.reviewInput !== undefined
          ? body.reviewInput
          : body.reviewUrl || body.placeId || "";

      if (rawInput && rawInput.trim().length > 0) {
        const normalized = parseAndNormalizeGoogleReviewInput(rawInput);
        if (normalized.error) {
          return NextResponse.json({ error: normalized.error }, { status: 400 });
        }
        body.placeId = normalized.placeId ?? body.placeId ?? null;
        body.reviewUrl =
          normalized.reviewUrl ??
          (body.placeId ? buildGoogleReviewUrlFromPlaceId(body.placeId) : null);
        if (body.reviewUrl) {
          warning = await checkGoogleUrlReachable(body.reviewUrl);
        }
      } else {
        body.placeId = null;
        body.reviewUrl = null;
      }
    }

    const supabase = await createClient();
    const updated = await updateBusiness(supabase, id, {
      name: body.name,
      brandColor: body.brandColor,
      lowRatingThreshold: body.lowRatingThreshold,
      mode: body.mode,
      placeId: body.placeId,
      reviewUrl: body.reviewUrl,
      useExternalReviewUrl:
        body.reviewUrl !== undefined
          ? Boolean(body.reviewUrl || body.placeId)
          : undefined,
      feedbackEmail: body.feedbackEmail,
      status: body.status,
    });

    if (!updated) {
      return NextResponse.json({ error: "Business not found." }, { status: 404 });
    }

    return NextResponse.json({ business: updated, warning });
  } catch {
    return NextResponse.json({ error: "Invalid update payload." }, { status: 400 });
  }
}
