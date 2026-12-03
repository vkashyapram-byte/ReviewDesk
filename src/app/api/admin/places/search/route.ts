import { NextResponse } from "next/server";
import { getActiveSession } from "@/lib/auth/session";
import { searchGooglePlaces } from "@/lib/google/places";
import { applyApiNoStoreHeaders } from "@/lib/security";

export async function GET(request: Request) {
  const session = await getActiveSession();
  if (!session || session.profile.role !== "admin") {
    return applyApiNoStoreHeaders(
      NextResponse.json({ error: "Admin access required." }, { status: 403 })
    );
  }

  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q") ?? "";
  const result = await searchGooglePlaces(q);

  return applyApiNoStoreHeaders(NextResponse.json(result, { status: 200 }));
}
