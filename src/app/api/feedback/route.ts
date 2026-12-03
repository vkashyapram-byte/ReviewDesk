import { NextResponse } from "next/server";
import { createPrivateFeedback, getTagWithBusinessByCode } from "@/lib/db/repository";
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
  const limit = checkRateLimit(`feedback:${ip}`, 15, 60 * 1000);
  if (!limit.allowed) {
    return applyApiNoStoreHeaders(
      NextResponse.json(
        { error: "Too many feedback submissions. Please wait a moment." },
        { status: 429, headers: { "Retry-After": String(limit.retryAfterSec) } }
      )
    );
  }

  try {
    const body = (await request.json()) as {
      code?: unknown;
      scanId?: number | null;
      rating?: number;
      message?: unknown;
      contactName?: unknown;
      contactInfo?: unknown;
      website?: unknown; // honeypot field
    };

    if (typeof body.website === "string" && body.website.trim().length > 0) {
      return applyApiNoStoreHeaders(NextResponse.json({ ok: true }, { status: 200 }));
    }

    const code = sanitizeText(body.code, 40);
    const message = sanitizeText(body.message, 2000);
    const contactName = sanitizeText(body.contactName, 100) || null;
    const contactInfo = sanitizeText(body.contactInfo, 120) || null;
    const rating = Number(body.rating);
    const scanId =
      body.scanId !== undefined &&
      body.scanId !== null &&
      Number.isFinite(Number(body.scanId)) &&
      Number(body.scanId) > 0
        ? Number(body.scanId)
        : null;

    if (!code || !Number.isInteger(rating) || rating < 1 || rating > 5) {
      return applyApiNoStoreHeaders(
        NextResponse.json(
          { error: "Valid tag code and rating are required." },
          { status: 400 }
        )
      );
    }
    if (message.length < 2) {
      return applyApiNoStoreHeaders(
        NextResponse.json(
          { error: "Please enter a brief message (2 to 2000 characters)." },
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

    const feedback = await createPrivateFeedback({
      code,
      scanId,
      rating,
      message,
      contactName,
      contactInfo,
    });

    if (!feedback) {
      return applyApiNoStoreHeaders(
        NextResponse.json({ error: "Failed to save feedback." }, { status: 500 })
      );
    }

    return applyApiNoStoreHeaders(NextResponse.json({ ok: true, feedback }, { status: 201 }));
  } catch {
    return applyApiNoStoreHeaders(
      NextResponse.json({ error: "Invalid request payload." }, { status: 400 })
    );
  }
}
