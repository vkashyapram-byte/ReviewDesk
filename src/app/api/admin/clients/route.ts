import { createClient as createSupabaseAdminClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { getActiveSession } from "@/lib/auth/session";
import { applyApiNoStoreHeaders, sanitizeText, verifySameOrigin } from "@/lib/security";
import { getSupabaseEnv } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return applyApiNoStoreHeaders(
      NextResponse.json({ error: "Cross-origin requests are not permitted." }, { status: 403 })
    );
  }

  const session = await getActiveSession();
  if (!session || session.profile.role !== "admin") {
    return applyApiNoStoreHeaders(
      NextResponse.json({ error: "Admin access required." }, { status: 403 })
    );
  }

  try {
    const body = (await request.json()) as {
      businessId?: unknown;
      email?: unknown;
      name?: unknown;
      password?: unknown;
    };

    const businessId = sanitizeText(body.businessId, 64);
    const email = sanitizeText(body.email, 254).toLowerCase();
    const name = sanitizeText(body.name, 80);
    const password = typeof body.password === "string" ? body.password : "";

    if (!businessId || !EMAIL_RE.test(email)) {
      return applyApiNoStoreHeaders(
        NextResponse.json(
          { error: "Valid business ID and client email are required." },
          { status: 400 }
        )
      );
    }

    const supabase = await createClient();

    // Check if profile already exists for this email
    const { data: existingProfile } = await supabase
      .from("profiles")
      .select("id, role, email")
      .ilike("email", email)
      .maybeSingle();

    if (existingProfile) {
      const { error: linkErr } = await supabase
        .from("client_business")
        .upsert({ client_id: existingProfile.id, business_id: businessId });
      if (linkErr) {
        return applyApiNoStoreHeaders(
          NextResponse.json({ error: linkErr.message }, { status: 400 })
        );
      }
      return applyApiNoStoreHeaders(
        NextResponse.json({ ok: true, linkedExisting: true, email: existingProfile.email })
      );
    }

    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

    // If no password supplied (or no service-role key), create a pending invite so client auto-links on signup / Google OAuth
    if (!password || !serviceRoleKey) {
      if (password && !serviceRoleKey) {
        return applyApiNoStoreHeaders(
          NextResponse.json(
            {
              error:
                "To pre-assign a password before signup, set SUPABASE_SERVICE_ROLE_KEY — or leave Password empty to send a pending invite (auto-links when the client signs up with email or Google).",
            },
            { status: 400 }
          )
        );
      }

      const { error: inviteErr } = await supabase.from("client_invites").upsert(
        {
          email,
          business_id: businessId,
          consumed_at: null,
        },
        { onConflict: "email,business_id" }
      );
      if (inviteErr) {
        return applyApiNoStoreHeaders(
          NextResponse.json({ error: inviteErr.message }, { status: 400 })
        );
      }

      return applyApiNoStoreHeaders(
        NextResponse.json({ ok: true, invited: true, email }, { status: 201 })
      );
    }

    if (password.length < 8) {
      return applyApiNoStoreHeaders(
        NextResponse.json(
          { error: "Password must be at least 8 characters for a new client account." },
          { status: 400 }
        )
      );
    }

    const { url } = getSupabaseEnv();
    const adminAuth = createSupabaseAdminClient(url, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const { data: created, error: createErr } = await adminAuth.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { name: name || email.split("@")[0] },
    });

    if (createErr || !created.user) {
      return applyApiNoStoreHeaders(
        NextResponse.json(
          { error: createErr?.message || "Failed to create Auth user." },
          { status: 400 }
        )
      );
    }

    const { error: profErr } = await supabase.from("profiles").upsert(
      {
        id: created.user.id,
        role: "client",
        name: name || email.split("@")[0],
        email,
      },
      { onConflict: "id" }
    );
    if (profErr) {
      return applyApiNoStoreHeaders(NextResponse.json({ error: profErr.message }, { status: 400 }));
    }

    const { error: linkErr } = await supabase.from("client_business").upsert({
      client_id: created.user.id,
      business_id: businessId,
    });
    if (linkErr) {
      return applyApiNoStoreHeaders(NextResponse.json({ error: linkErr.message }, { status: 400 }));
    }

    return applyApiNoStoreHeaders(
      NextResponse.json({ ok: true, createdUser: true, email }, { status: 201 })
    );
  } catch {
    return applyApiNoStoreHeaders(
      NextResponse.json({ error: "Invalid request payload." }, { status: 400 })
    );
  }
}
