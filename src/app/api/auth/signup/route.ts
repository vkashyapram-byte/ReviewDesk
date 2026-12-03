import { NextResponse } from "next/server";
import { getProfileById } from "@/lib/db/repository";
import {
  applyApiNoStoreHeaders,
  checkRateLimit,
  getClientIp,
  getSafeRequestOrigin,
  resolvePostAuthPath,
  sanitizeText,
  verifySameOrigin,
} from "@/lib/security";
import { createClient } from "@/lib/supabase/server";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return applyApiNoStoreHeaders(
      NextResponse.json({ error: "Cross-origin requests are not permitted." }, { status: 403 })
    );
  }

  const ip = getClientIp(request);
  const limit = checkRateLimit(`auth:signup:${ip}`, 10, 10 * 60 * 1000);
  if (!limit.allowed) {
    return applyApiNoStoreHeaders(
      NextResponse.json(
        { error: "Too many signup attempts. Please try again later." },
        { status: 429, headers: { "Retry-After": String(limit.retryAfterSec) } }
      )
    );
  }

  try {
    const body = (await request.json()) as {
      name?: unknown;
      email?: unknown;
      password?: unknown;
      next?: unknown;
    };

    const name = sanitizeText(body.name, 80);
    const email = sanitizeText(body.email, 254).toLowerCase();
    const password = typeof body.password === "string" ? body.password : "";

    if (!name || name.length < 2) {
      return applyApiNoStoreHeaders(
        NextResponse.json({ error: "Full name is required (at least 2 characters)." }, { status: 400 })
      );
    }

    if (!EMAIL_RE.test(email)) {
      return applyApiNoStoreHeaders(
        NextResponse.json({ error: "Enter a valid email address." }, { status: 400 })
      );
    }

    if (password.length < 8 || password.length > 128) {
      return applyApiNoStoreHeaders(
        NextResponse.json(
          { error: "Password must be between 8 and 128 characters." },
          { status: 400 }
        )
      );
    }

    const baseOrigin = getSafeRequestOrigin(request);
    const supabase = await createClient();

    // Role is intentionally omitted; Postgres trigger handle_new_auth_user() enforces 'client'.
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { name },
        emailRedirectTo: `${baseOrigin}/auth/callback`,
      },
    });

    if (error || !data.user) {
      const msg = error?.message?.toLowerCase() ?? "";
      if (msg.includes("already registered") || msg.includes("already exists")) {
        return applyApiNoStoreHeaders(
          NextResponse.json(
            {
              error:
                "An account with this email already exists. Try signing in or continuing with Google.",
            },
            { status: 409 }
          )
        );
      }
      return applyApiNoStoreHeaders(
        NextResponse.json(
          { error: error?.message || "Unable to create client account." },
          { status: 400 }
        )
      );
    }

    if (!data.session) {
      return applyApiNoStoreHeaders(
        NextResponse.json(
          {
            requiresEmailVerification: true,
            message:
              "Account created. Check your inbox to verify your email, then sign in.",
          },
          { status: 201 }
        )
      );
    }

    const profile = await getProfileById(supabase, data.user.id);
    const redirectTo = profile
      ? resolvePostAuthPath(profile.role, body.next)
      : "/dashboard";

    return applyApiNoStoreHeaders(
      NextResponse.json(
        {
          profile,
          redirectTo,
          requiresEmailVerification: false,
        },
        { status: 201 }
      )
    );
  } catch {
    return applyApiNoStoreHeaders(
      NextResponse.json({ error: "Invalid request payload." }, { status: 400 })
    );
  }
}
