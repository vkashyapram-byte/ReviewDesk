import { NextResponse } from "next/server";
import { getProfileById } from "@/lib/db/repository";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      email?: string;
      password?: string;
      next?: string;
    };

    const email = body.email?.trim() ?? "";
    const password = body.password ?? "";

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
      await supabase.auth.signOut();
      return NextResponse.json(
        { error: "No ReviewDesk profile is configured for this account." },
        { status: 403 }
      );
    }

    const requestedNext =
      body.next && body.next.startsWith("/") && !body.next.startsWith("//")
        ? body.next
        : null;

    let redirectTo = profile.role === "admin" ? "/admin" : "/dashboard";
    if (requestedNext) {
      // Prevent redirecting a client into /admin after login
      if (!(profile.role !== "admin" && requestedNext.startsWith("/admin"))) {
        redirectTo = requestedNext;
      }
    }

    return NextResponse.json({ profile, redirectTo });
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }
}
