import { createClient as createSupabaseAdminClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { getActiveSession } from "@/lib/auth/session";
import { getSupabaseEnv } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const session = await getActiveSession();
  if (!session || session.profile.role !== "admin") {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  try {
    const body = (await request.json()) as {
      businessId?: string;
      email?: string;
      name?: string;
      password?: string;
    };

    const businessId = body.businessId?.trim();
    const email = body.email?.trim().toLowerCase();
    const name = body.name?.trim();
    const password = body.password;

    if (!businessId || !email) {
      return NextResponse.json(
        { error: "Business and client email are required." },
        { status: 400 }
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
        return NextResponse.json({ error: linkErr.message }, { status: 400 });
      }
      return NextResponse.json({ ok: true, linkedExisting: true, email: existingProfile.email });
    }

    // Creating a brand-new Auth user requires SUPABASE_SERVICE_ROLE_KEY
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
    if (!serviceRoleKey) {
      return NextResponse.json(
        {
          error:
            "SUPABASE_SERVICE_ROLE_KEY is required on the server to create brand-new Auth users. Add it to env vars or assign an existing client email.",
        },
        { status: 400 }
      );
    }

    if (!password || password.length < 6) {
      return NextResponse.json(
        { error: "Password must be at least 6 characters for a new client account." },
        { status: 400 }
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
      return NextResponse.json(
        { error: createErr?.message || "Failed to create Auth user." },
        { status: 400 }
      );
    }

    const { error: profErr } = await supabase.from("profiles").insert({
      id: created.user.id,
      role: "client",
      name: name || email.split("@")[0],
      email,
    });
    if (profErr) {
      return NextResponse.json({ error: profErr.message }, { status: 400 });
    }

    const { error: linkErr } = await supabase.from("client_business").insert({
      client_id: created.user.id,
      business_id: businessId,
    });
    if (linkErr) {
      return NextResponse.json({ error: linkErr.message }, { status: 400 });
    }

    return NextResponse.json({ ok: true, createdUser: true, email }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }
}
