import { NextResponse } from "next/server";
import { resolveDemoCredentials } from "@/lib/auth/demo";
import { VIEW_AS_COOKIE_NAME } from "@/lib/auth/session";
import { getProfileById } from "@/lib/db/repository";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      email?: string;
      password?: string;
      demoProfileId?: string;
      demoRole?: "admin" | "client";
    };

    const demo = resolveDemoCredentials({
      profileId: body.demoProfileId,
      role: body.demoRole,
    });

    const email = demo?.email ?? body.email?.trim() ?? "";
    const password = demo?.password ?? body.password ?? "";

    if (!email || !password) {
      return NextResponse.json(
        { error: "Email and password are required." },
        { status: 400 }
      );
    }

    const supabase = await createClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error || !data.user) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    const profile = await getProfileById(supabase, data.user.id);
    if (!profile) {
      return NextResponse.json(
        { error: "Profile not found for this account." },
        { status: 403 }
      );
    }

    const response = NextResponse.json({
      profile,
      redirectTo: profile.role === "admin" ? "/admin" : "/dashboard",
    });
    response.cookies.delete(VIEW_AS_COOKIE_NAME);
    return response;
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }
}
