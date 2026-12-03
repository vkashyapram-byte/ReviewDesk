import { NextResponse } from "next/server";
import { getTagWithBusinessByCode, recordRating } from "@/lib/db/repository";
import {
  applyApiNoStoreHeaders,
  checkRateLimit,
  getClientIp,
  sanitizeText,
  verifySameOrigin,
} from "@/lib/security";

export async function POST(request: Request) {
  if (!verifySameOrigin(request)) {
    return applyApiNoStoreHeaders(
      NextResponse.json({ error: "Cross-origin requests are not permitted." }, { status: 403 })
    );
  }

  const ip = getClientIp(request);
  const limit = checkRateLimit(`rate:${ip}`, 30, 60 * 1000);
  if (!limit.allowed) {
    return applyApiNoStoreHeaders(
      NextResponse.json(
        { error: "Too many rating requests. Please slow down." },
        { status: 429, headers: { "Retry-After": String(limit.retryAfterSec) } }
      )
    );
  }

  try {
    const body = (await request.json()) as {
      code?: unknown;
      scanId?: number | null;
      stars?: number;
    };

    const code = sanitizeText(body.code, 40);
    const stars = Number(body.stars);
    const scanId =
      body.scanId !== undefined &&
      body.scanId !== null &&
      Number.isFinite(Number(body.scanId)) &&
      Number(body.scanId) > 0
        ? Number(body.scanId)
        : null;

    if (!code || !Number.isInteger(stars) || stars < 1 || stars > 5) {
      return applyApiNoStoreHeaders(
        NextResponse.json(
          { error: "Valid tag code and star rating (1–5) are required." },
          { status: 400 }
        )
      );
    }

    const found = await getTagWithBusinessByCode(code);
    if (!found) {
      return applyApiNoStoreHeaders(
        NextResponse.json({ error: "Tag not found." }, { status: 404 })
      );
    }
    if (found.tag.status !== "active" || found.business.status !== "active") {
      return applyApiNoStoreHeaders(
        NextResponse.json(
          { error: "This tag is currently paused or inactive." },
          { status: 409 }
        )
      );
    }

    const result = await recordRating({ code, scanId, stars });
    if (!result) {
      return applyApiNoStoreHeaders(
        NextResponse.json({ error: "Could not record rating." }, { status: 500 })
      );
    }

    return applyApiNoStoreHeaders(NextResponse.json(result, { status: 201 }));
  } catch {
    return applyApiNoStoreHeaders(
      NextResponse.json({ error: "Invalid request payload." }, { status: 400 })
    );
  }
}
