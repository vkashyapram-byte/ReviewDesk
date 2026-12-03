import { NextResponse } from "next/server";
import { getActiveSession } from "@/lib/auth/session";
import { deleteBusiness, updateBusiness } from "@/lib/db/repository";
import type { BusinessMode, BusinessStatus } from "@/lib/db/types";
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

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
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

  const { id } = await context.params;

  try {
    const body = (await request.json()) as Partial<{
      name: unknown;
      brandColor: unknown;
      lowRatingThreshold: number;
      mode: BusinessMode;
      placeId: unknown;
      reviewUrl: unknown;
      reviewInput: unknown;
      feedbackEmail: unknown;
      status: BusinessStatus;
    }>;

    let name: string | undefined;
    if (body.name !== undefined) {
      name = sanitizeText(body.name, 120);
      if (name.length < 2) {
        return applyApiNoStoreHeaders(
          NextResponse.json(
            { error: "Business name must be at least 2 characters." },
            { status: 400 }
          )
        );
      }
    }

    if (body.lowRatingThreshold !== undefined) {
      const n = Number(body.lowRatingThreshold);
      if (!Number.isInteger(n) || n < 1 || n > 5) {
        return applyApiNoStoreHeaders(
          NextResponse.json(
            { error: "Low-rating threshold must be between 1 and 5." },
            { status: 400 }
          )
        );
      }
      body.lowRatingThreshold = n;
    }

    let placeId = body.placeId !== undefined ? sanitizeText(body.placeId, 200) || null : undefined;
    let reviewUrl =
      body.reviewUrl !== undefined ? sanitizeText(body.reviewUrl, 500) || null : undefined;
    let warning: string | null = null;

    if (
      body.reviewInput !== undefined ||
      body.reviewUrl !== undefined ||
      body.placeId !== undefined
    ) {
      const rawInput =
        body.reviewInput !== undefined
          ? sanitizeText(body.reviewInput, 500)
          : reviewUrl || placeId || "";

      if (rawInput.length > 0) {
        const normalized = parseAndNormalizeGoogleReviewInput(rawInput);
        if (normalized.error) {
          return applyApiNoStoreHeaders(NextResponse.json({ error: normalized.error }, { status: 400 }));
        }
        placeId = normalized.placeId ?? placeId ?? null;
        reviewUrl =
          normalized.reviewUrl ??
          (placeId ? buildGoogleReviewUrlFromPlaceId(placeId) : null);
        if (reviewUrl) {
          warning = await checkGoogleUrlReachable(reviewUrl);
        }
      } else {
        placeId = null;
        reviewUrl = null;
      }
    }

    const supabase = await createClient();
    const updated = await updateBusiness(supabase, id, {
      name,
      brandColor: body.brandColor !== undefined ? sanitizeHexColor(body.brandColor) : undefined,
      lowRatingThreshold: body.lowRatingThreshold,
      mode: body.mode,
      placeId,
      reviewUrl,
      useExternalReviewUrl:
        reviewUrl !== undefined ? Boolean(reviewUrl || placeId) : undefined,
      feedbackEmail:
        body.feedbackEmail !== undefined
          ? sanitizeText(body.feedbackEmail, 254) || null
          : undefined,
      status: body.status,
    });

    if (!updated) {
      return applyApiNoStoreHeaders(
        NextResponse.json({ error: "Business not found." }, { status: 404 })
      );
    }

    return applyApiNoStoreHeaders(NextResponse.json({ business: updated, warning }));
  } catch {
    return applyApiNoStoreHeaders(
      NextResponse.json({ error: "Invalid update payload." }, { status: 400 })
    );
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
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

  const { id } = await context.params;
  const supabase = await createClient();
  const deleted = await deleteBusiness(supabase, id);

  if (!deleted) {
    return applyApiNoStoreHeaders(
      NextResponse.json({ error: "Business not found." }, { status: 404 })
    );
  }

  return applyApiNoStoreHeaders(NextResponse.json({ ok: true, id }));
}
