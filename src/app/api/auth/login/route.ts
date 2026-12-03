import { NextResponse } from "next/server";
import { getProfileById } from "@/lib/db/repository";
import {
  applyApiNoStoreHeaders,
  checkRateLimit,
  getClientIp,
  resolvePostAuthPath,
  sanitizeText,
  verifySameOrigin,
} from "@/lib/security";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return applyApiNoStoreHeaders(
      NextResponse.json({ error: "Cross-origin requests are not permitted." }, { status: 403 })
    );
  }

  const ip = getClientIp(request);
  const limit = checkRateLimit(`auth:login:${ip}`, 25, 10 * 60 * 1000);
  if (!limit.allowed) {
    return applyApiNoStoreHeaders(
      NextResponse.json(
        { error: "Too many sign-in attempts. Please wait and try again." },
        { status: 429, headers: { "Retry-After": String(limit.retryAfterSec) } }
      )
    );
  }

  try {
    const body = (await request.json()) as {
      email?: unknown;
      password?: unknown;
      next?: unknown;
    };

    const email = sanitizeText(body.email, 254).toLowerCase();
    const password = typeof body.password === "string" ? body.password : "";

    if (!email || !password) {
      return applyApiNoStoreHeaders(
        NextResponse.json({ error: "Email and password are required." }, { status: 400 })
      );
    }

    const supabase = await createClient();
    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error || !data.user) {
      return applyApiNoStoreHeaders(
        NextResponse.json({ error: "Invalid email or password." }, { status: 401 })
      );
    }

    const profile = await getProfileById(supabase, data.user.id);
    if (!profile) {
      await supabase.auth.signOut();
      return applyApiNoStoreHeaders(
        NextResponse.json(
          { error: "No ReviewDesk profile is configured for this account." },
          { status: 403 }
        )
      );
    }

    const redirectTo = resolvePostAuthPath(profile.role, body.next);
    return applyApiNoStoreHeaders(NextResponse.json({ profile, redirectTo }));
  } catch {
    return applyApiNoStoreHeaders(
      NextResponse.json({ error: "Invalid request payload." }, { status: 400 })
    );
  }
}
