import { NextResponse } from "next/server";
import { resolveDemoCredentials } from "@/lib/auth/demo";
import { getActiveSession, VIEW_AS_COOKIE_NAME } from "@/lib/auth/session";
import { getProfileById } from "@/lib/db/repository";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      role?: "admin" | "client";
      profileId?: string;
      viewAsBusinessId?: string | null;
    };

    const current = await getActiveSession();
    if (body.viewAsBusinessId !== undefined) {
      if (!current || current.profile.role !== "admin") {
        return NextResponse.json({ error: "Admin access required." }, { status: 403 });
      }
      const response = NextResponse.json({
        profile: current.profile,
        viewAsBusinessId: body.viewAsBusinessId,
      });
      if (body.viewAsBusinessId) {
        response.cookies.set(VIEW_AS_COOKIE_NAME, body.viewAsBusinessId, {
          httpOnly: true,
          sameSite: "lax",
          path: "/",
        });
      } else {
        response.cookies.delete(VIEW_AS_COOKIE_NAME);
      }
      return response;
    }

    const demo = resolveDemoCredentials({
      profileId: body.profileId,
      role: body.role,
    });
    if (!demo) {
      return NextResponse.json({ error: "Target account not found." }, { status: 404 });
    }

    const supabase = await createClient();
    const { data, error } = await supabase.auth.signInWithPassword(demo);
    if (error || !data.user) {
      return NextResponse.json({ error: "Could not switch account." }, { status: 401 });
    }

    const profile = await getProfileById(supabase, data.user.id);
    const response = NextResponse.json({
      profile,
      viewAsBusinessId: null,
    });
    response.cookies.delete(VIEW_AS_COOKIE_NAME);
    return response;
  } catch {
    return NextResponse.json({ error: "Invalid switch request." }, { status: 400 });
  }
}
