import { NextResponse } from "next/server";
import { getActiveSession } from "@/lib/auth/session";
import { updateFeedbackStatus } from "@/lib/db/repository";
import type { FeedbackStatus } from "@/lib/db/types";
import { applyApiNoStoreHeaders, verifySameOrigin } from "@/lib/security";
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
  if (!session) {
    return applyApiNoStoreHeaders(
      NextResponse.json({ error: "Authentication required." }, { status: 401 })
    );
  }

  const { id } = await context.params;
  const feedbackId = Number(id);
  if (!Number.isInteger(feedbackId) || feedbackId <= 0) {
    return applyApiNoStoreHeaders(
      NextResponse.json({ error: "Invalid feedback ID." }, { status: 400 })
    );
  }

  try {
    const body = (await request.json()) as { status?: FeedbackStatus };
    if (body.status !== "new" && body.status !== "read" && body.status !== "resolved") {
      return applyApiNoStoreHeaders(
        NextResponse.json({ error: "Invalid feedback status." }, { status: 400 })
      );
    }

    const supabase = await createClient();
    const updated = await updateFeedbackStatus(supabase, feedbackId, body.status);
    if (!updated) {
      return applyApiNoStoreHeaders(
        NextResponse.json({ error: "Feedback entry not found." }, { status: 404 })
      );
    }

    return applyApiNoStoreHeaders(NextResponse.json({ feedback: updated }));
  } catch {
    return applyApiNoStoreHeaders(
      NextResponse.json({ error: "Invalid request payload." }, { status: 400 })
    );
  }
}
