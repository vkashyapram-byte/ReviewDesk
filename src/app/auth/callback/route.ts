import { NextResponse } from "next/server";
import { getProfileById } from "@/lib/db/repository";
import { getSafeRequestOrigin, resolvePostAuthPath, sanitizeText } from "@/lib/security";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const baseOrigin = getSafeRequestOrigin(request);

  const oauthError = searchParams.get("error");
  const oauthErrorDescription = searchParams.get("error_description");
  if (oauthError) {
    const message = sanitizeText(oauthErrorDescription || oauthError, 200);
    return NextResponse.redirect(
      `${baseOrigin}/login?error=${encodeURIComponent(message || "Authentication failed.")}`
    );
  }

  const code = searchParams.get("code");
  const nextParam = searchParams.get("next");

  if (!code) {
    return NextResponse.redirect(`${baseOrigin}/login`);
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);

  if (error || !data.user) {
    return NextResponse.redirect(
      `${baseOrigin}/login?error=${encodeURIComponent(
        "Sign-in session expired or failed. Please try again."
      )}`
    );
  }

  const profile = await getProfileById(supabase, data.user.id);
  if (!profile) {
    await supabase.auth.signOut();
    return NextResponse.redirect(
      `${baseOrigin}/login?error=${encodeURIComponent(
        "No ReviewDesk profile is linked to this account yet."
      )}`
    );
  }

  const target = resolvePostAuthPath(profile.role, nextParam);
  return NextResponse.redirect(`${baseOrigin}${target}`);
}
