import { NextResponse } from "next/server";
import { getActiveSession } from "@/lib/auth/session";
import { createTag, getBusinessById, listTags } from "@/lib/db/repository";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const session = await getActiveSession();
  if (!session || session.profile.role !== "admin") {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const businessId = searchParams.get("businessId") ?? undefined;
  const supabase = await createClient();
  const tags = await listTags(supabase, businessId);
  return NextResponse.json({ tags });
}

export async function POST(request: Request) {
  const session = await getActiveSession();
  if (!session || session.profile.role !== "admin") {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  try {
    const body = (await request.json()) as {
      businessId?: string;
      label?: string;
      code?: string;
      destinationOverride?: string | null;
    };

    const supabase = await createClient();
    if (!body.businessId || !(await getBusinessById(supabase, body.businessId))) {
      return NextResponse.json({ error: "Valid business is required." }, { status: 400 });
    }
    const label = body.label?.trim() ?? "";
    if (label.length < 1) {
      return NextResponse.json({ error: "Tag label is required." }, { status: 400 });
    }

    try {
      const tag = await createTag(supabase, {
        businessId: body.businessId,
        label,
        code: body.code,
        destinationOverride: body.destinationOverride,
      });
      return NextResponse.json({ tag }, { status: 201 });
    } catch (err) {
      const message = err instanceof Error ? err.message : "";
      if (message.toLowerCase().includes("duplicate") || message.toLowerCase().includes("unique")) {
        return NextResponse.json(
          { error: "That short code is already in use. Choose another code." },
          { status: 409 }
        );
      }
      throw err;
    }
  } catch {
    return NextResponse.json({ error: "Failed to create tag." }, { status: 400 });
  }
}
