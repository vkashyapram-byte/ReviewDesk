import { NextResponse } from "next/server";
import { getTagWithBusinessByCode, recordRating } from "@/lib/db/repository";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      code?: string;
      scanId?: number | null;
      stars?: number;
    };

    const code = body.code?.trim();
    const stars = Number(body.stars);
    const scanId =
      body.scanId !== undefined &&
      body.scanId !== null &&
      Number.isFinite(Number(body.scanId)) &&
      Number(body.scanId) > 0
        ? Number(body.scanId)
        : null;

    if (!code || !Number.isInteger(stars) || stars < 1 || stars > 5) {
      return NextResponse.json(
        { error: "Valid tag code and star rating (1–5) are required." },
        { status: 400 }
      );
    }

    const found = await getTagWithBusinessByCode(code);
    if (!found) {
      return NextResponse.json({ error: "Tag not found." }, { status: 404 });
    }
    if (found.tag.status !== "active" || found.business.status !== "active") {
      return NextResponse.json(
        { error: "This tag is currently paused or inactive." },
        { status: 409 }
      );
    }

    const result = await recordRating({ code, scanId, stars });
    if (!result) {
      return NextResponse.json({ error: "Could not record rating." }, { status: 500 });
    }

    return NextResponse.json(result, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }
}
