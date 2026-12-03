import { NextResponse } from "next/server";
import { getActiveSession } from "@/lib/auth/session";
import { getTagById } from "@/lib/db/repository";
import { generateQrPng, generateQrSvg } from "@/lib/qr";
import { createClient } from "@/lib/supabase/server";

function getBaseUrl(request: Request): string {
  const url = new URL(request.url);
  const host = request.headers.get("host") || url.host;
  const proto =
    request.headers.get("x-forwarded-proto") || url.protocol.replace(":", "") || "http";
  return `${proto}://${host}`;
}

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getActiveSession();
  if (!session || session.profile.role !== "admin") {
    return NextResponse.json({ error: "Admin access required." }, { status: 403 });
  }

  const { id } = await context.params;
  const supabase = await createClient();
  const tag = await getTagById(supabase, id);
  if (!tag) {
    return NextResponse.json({ error: "Tag not found." }, { status: 404 });
  }

  const { searchParams } = new URL(request.url);
  const fmt = searchParams.get("fmt") === "svg" ? "svg" : "png";
  const download = searchParams.get("download") === "1";
  const size = Number(searchParams.get("size") || "512");
  const fg = searchParams.get("fg") || undefined;
  const bg = searchParams.get("bg") || undefined;

  const targetUrl = `${getBaseUrl(request)}/r/${tag.code}`;

  if (fmt === "svg") {
    const svg = await generateQrSvg(targetUrl, { size, fg, bg });
    return new NextResponse(svg, {
      status: 200,
      headers: {
        "Content-Type": "image/svg+xml; charset=utf-8",
        "Content-Disposition": `${download ? "attachment" : "inline"}; filename="reviewdesk-${tag.code}.svg"`,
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
      "Cache-Control": "no-store",
    },
  });
}
