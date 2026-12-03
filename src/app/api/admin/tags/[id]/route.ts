import { NextResponse } from "next/server";
import { getActiveSession } from "@/lib/auth/session";
import { updateTag } from "@/lib/db/repository";
import type { TagStatus } from "@/lib/db/types";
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
      label: string;
      status: TagStatus;
      destinationOverride: string | null;
    }>;

    const supabase = await createClient();
    const tag = await updateTag(supabase, id, body, session.profile.id);
    if (!tag) {
      return NextResponse.json({ error: "Tag not found." }, { status: 404 });
    }

    return NextResponse.json({ tag });
  } catch {
    return NextResponse.json({ error: "Failed to update tag." }, { status: 400 });
  }
}
