import { NextResponse } from "next/server";
import { getActiveSession } from "@/lib/auth/session";
import { createTag, getBusinessById, listTags } from "@/lib/db/repository";
import {
  applyApiNoStoreHeaders,
  sanitizeHttpsUrl,
  sanitizeText,
  verifySameOrigin,
} from "@/lib/security";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const session = await getActiveSession();
  if (!session || session.profile.role !== "admin") {
    return applyApiNoStoreHeaders(
      NextResponse.json({ error: "Admin access required." }, { status: 403 })
    );
  }

  const { searchParams } = new URL(request.url);
  const businessId = searchParams.get("businessId") ?? undefined;
  const supabase = await createClient();
  const tags = await listTags(supabase, businessId);
  return applyApiNoStoreHeaders(NextResponse.json({ tags }));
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
      businessId?: string;
      label?: unknown;
      code?: unknown;
      destinationOverride?: unknown;
    };

    const supabase = await createClient();
    if (!body.businessId || !(await getBusinessById(supabase, body.businessId))) {
      return applyApiNoStoreHeaders(
        NextResponse.json({ error: "Valid business is required." }, { status: 400 })
      );
    }

    const label = sanitizeText(body.label, 80);
    if (label.length < 1) {
      return applyApiNoStoreHeaders(
        NextResponse.json({ error: "Tag label is required." }, { status: 400 })
      );
    }

    const rawOverride = sanitizeText(body.destinationOverride, 500);
    const destinationOverride = rawOverride ? sanitizeHttpsUrl(rawOverride) : null;
    if (rawOverride && !destinationOverride) {
      return applyApiNoStoreHeaders(
        NextResponse.json(
          { error: "Destination override must be a valid https:// URL." },
          { status: 400 }
        )
      );
    }

    try {
      const tag = await createTag(supabase, {
        businessId: body.businessId,
        label,
        code: typeof body.code === "string" ? body.code : undefined,
        destinationOverride,
      });
      return applyApiNoStoreHeaders(NextResponse.json({ tag }, { status: 201 }));
    } catch (err) {
      const message = err instanceof Error ? err.message : "";
      if (message.toLowerCase().includes("duplicate") || message.toLowerCase().includes("unique")) {
        return applyApiNoStoreHeaders(
          NextResponse.json(
            { error: "That short code is already in use. Choose another code." },
            { status: 409 }
          )
        );
      }
      throw err;
    }
  } catch {
    return applyApiNoStoreHeaders(
      NextResponse.json({ error: "Failed to create tag." }, { status: 400 })
    );
  }
}
