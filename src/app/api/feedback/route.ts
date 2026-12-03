import { NextResponse } from "next/server";
import { createPrivateFeedback, getTagWithBusinessByCode } from "@/lib/db/repository";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      code?: string;
      scanId?: number | null;
      rating?: number;
      message?: string;
      contactName?: string;
      contactInfo?: string;
      website?: string; // honeypot field
    };

    if (body.website && body.website.trim().length > 0) {
      return NextResponse.json({ ok: true }, { status: 200 });
    }

    const code = body.code?.trim();
    const message = body.message?.trim() ?? "";
    const rating = Number(body.rating);
    const scanId =
      body.scanId !== undefined &&
      body.scanId !== null &&
      Number.isFinite(Number(body.scanId)) &&
      Number(body.scanId) > 0
        ? Number(body.scanId)
        : null;

    if (!code || !Number.isInteger(rating) || rating < 1 || rating > 5) {
      return NextResponse.json(
        { error: "Valid tag code and rating are required." },
        { status: 400 }
      );
    }
    if (message.length < 2 || message.length > 2000) {
      return NextResponse.json(
        { error: "Please enter a brief message (2 to 2000 characters)." },
        { status: 400 }
      );
    }

    const found = await getTagWithBusinessByCode(code);
    if (!found) {
      return NextResponse.json({ error: "Tag not found." }, { status: 404 });
    }

    const feedback = await createPrivateFeedback({
      code,
      scanId,
      rating,
      message,
      contactName: body.contactName,
      contactInfo: body.contactInfo,
    });

    if (!feedback) {
      return NextResponse.json({ error: "Failed to save feedback." }, { status: 500 });
    }

    return NextResponse.json({ ok: true, feedback }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
  }
}
