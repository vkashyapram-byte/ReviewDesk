import { NextResponse } from "next/server";
import { getActiveSession } from "@/lib/auth/session";
import { searchGooglePlaces } from "@/lib/google/places";

export async function GET(request: Request) {
  const session = await getActiveSession();
  if (!session || session.profile.role !== "admin") {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const q = searchParams.get("q") ?? "";
  const result = await searchGooglePlaces(q);

  return NextResponse.json(result, { status: 200 });
}
