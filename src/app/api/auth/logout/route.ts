import { NextResponse } from "next/server";
import { VIEW_AS_COOKIE_NAME } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export async function POST() {
  const supabase = await createClient();
  await supabase.auth.signOut();

  const response = NextResponse.json({ ok: true });
  response.cookies.delete(VIEW_AS_COOKIE_NAME);
  return response;
}
