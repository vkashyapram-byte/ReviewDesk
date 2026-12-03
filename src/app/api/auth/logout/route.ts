import { NextResponse } from "next/server";
import { applyApiNoStoreHeaders, verifySameOrigin } from "@/lib/security";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return applyApiNoStoreHeaders(
      NextResponse.json({ error: "Cross-origin requests are not permitted." }, { status: 403 })
    );
  }

  const supabase = await createClient();
  await supabase.auth.signOut();
  return applyApiNoStoreHeaders(NextResponse.json({ ok: true }));
}
