import { NextResponse } from "next/server";
import { getActiveSession } from "@/lib/auth/session";
import { updateBusiness } from "@/lib/db/repository";
import type { BusinessMode, BusinessStatus } from "@/lib/db/types";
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
      reviewUrl: string | null;
      useExternalReviewUrl: boolean;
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

    const supabase = await createClient();
    const updated = await updateBusiness(supabase, id, body);
    if (!updated) {
      return NextResponse.json({ error: "Business not found." }, { status: 404 });
    }

    return NextResponse.json({ business: updated });
  } catch {
    return NextResponse.json({ error: "Invalid update payload." }, { status: 400 });
  }
}
