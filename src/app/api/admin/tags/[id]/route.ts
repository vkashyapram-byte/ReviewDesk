import { NextResponse } from "next/server";
import { getActiveSession } from "@/lib/auth/session";
import { updateTag } from "@/lib/db/repository";
import type { TagStatus } from "@/lib/db/types";
import {
  applyApiNoStoreHeaders,
  sanitizeHttpsUrl,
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
      label: unknown;
      status: TagStatus;
      destinationOverride: unknown;
    }>;

    let label: string | undefined;
    if (body.label !== undefined) {
      label = sanitizeText(body.label, 80);
      if (label.length < 1) {
        return applyApiNoStoreHeaders(
          NextResponse.json({ error: "Tag label cannot be empty." }, { status: 400 })
        );
      }
    }

    let destinationOverride: string | null | undefined;
    if (body.destinationOverride !== undefined) {
      const raw = sanitizeText(body.destinationOverride, 500);
      if (raw) {
        const clean = sanitizeHttpsUrl(raw);
        if (!clean) {
          return applyApiNoStoreHeaders(
            NextResponse.json(
              { error: "Destination override must be a valid https:// URL." },
              { status: 400 }
            )
          );
        }
        destinationOverride = clean;
      } else {
        destinationOverride = null;
      }
    }

    const supabase = await createClient();
    const tag = await updateTag(
      supabase,
      id,
      {
        label,
        status: body.status,
        destinationOverride,
      },
      session.profile.id
    );
    if (!tag) {
      return applyApiNoStoreHeaders(
        NextResponse.json({ error: "Tag not found." }, { status: 404 })
      );
    }

    return applyApiNoStoreHeaders(NextResponse.json({ tag }));
  } catch {
    return applyApiNoStoreHeaders(
      NextResponse.json({ error: "Failed to update tag." }, { status: 400 })
    );
  }
}
