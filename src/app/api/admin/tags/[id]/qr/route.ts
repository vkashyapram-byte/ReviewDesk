import { NextResponse } from "next/server";
import { getActiveSession } from "@/lib/auth/session";
import { getTagById } from "@/lib/db/repository";
import { generateQrPng, generateQrSvg } from "@/lib/qr";
import {
  applyApiNoStoreHeaders,
  getSafeRequestOrigin,
  sanitizeHexColor,
} from "@/lib/security";
import { createClient } from "@/lib/supabase/server";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getActiveSession();
  if (!session || session.profile.role !== "admin") {
    return applyApiNoStoreHeaders(
      NextResponse.json({ error: "Admin access required." }, { status: 403 })
    );
  }

  const { id } = await context.params;
  const supabase = await createClient();
  const tag = await getTagById(supabase, id);
  if (!tag) {
    return applyApiNoStoreHeaders(
      NextResponse.json({ error: "Tag not found." }, { status: 404 })
    );
  }

  const { searchParams } = new URL(request.url);
  const fmt = searchParams.get("fmt") === "svg" ? "svg" : "png";
  const download = searchParams.get("download") === "1";
  const size = Number(searchParams.get("size") || "512");
  const fg = searchParams.get("fg")
    ? sanitizeHexColor(searchParams.get("fg"), "#0f172a")
    : undefined;
  const bg = searchParams.get("bg")
    ? sanitizeHexColor(searchParams.get("bg"), "#ffffff")
    : undefined;

  const targetUrl = `${getSafeRequestOrigin(request)}/r/${tag.code}`;

  if (fmt === "svg") {
    const svg = await generateQrSvg(targetUrl, { size, fg, bg });
    return new NextResponse(svg, {
      status: 200,
      headers: {
        "Content-Type": "image/svg+xml; charset=utf-8",
        "Content-Disposition": `${download ? "attachment" : "inline"}; filename="reviewdesk-${tag.code}.svg"`,
        "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'",
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "no-store",
      },
    });
  }

  const png = await generateQrPng(targetUrl, { size, fg, bg });
  return new NextResponse(new Uint8Array(png), {
    status: 200,
    headers: {
      "Content-Type": "image/png",
      "Content-Disposition": `${download ? "attachment" : "inline"}; filename="reviewdesk-${tag.code}.png"`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "no-store",
    },
  });
}
