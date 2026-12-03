import { cookies, headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import { PauseCircle } from "lucide-react";
import { RatingPicker } from "@/components/rating-picker";
import {
  getTagWithBusinessByCode,
  logGoogleClick,
  logScanEvent,
  resolveGoogleDestination,
} from "@/lib/db/repository";

export const dynamic = "force-dynamic";

export default async function PublicTagPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const found = await getTagWithBusinessByCode(code);

  if (!found) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12">
        <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-xs">
          <h1 className="text-xl font-bold text-slate-900">Link not found</h1>
          <p className="mt-2 text-sm text-slate-600">
            We couldn&apos;t find a review link matching <code className="font-mono">{code}</code>.
          </p>
          <Link
            href="/"
            className="mt-6 inline-block rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white"
          >
            Back to Home
          </Link>
        </div>
      </main>
    );
  }

  const { tag, business } = found;

  if (tag.status !== "active" || business.status !== "active") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12">
        <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-xs">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-600">
            <PauseCircle className="h-6 w-6" />
          </div>
          <h1 className="mt-4 text-xl font-bold text-slate-900">This link is not active</h1>
          <p className="mt-2 text-sm text-slate-600">
            The review link for <span className="font-medium text-slate-900">{business.name}</span>{" "}
            is currently paused.
          </p>
        </div>
      </main>
    );
  }

  let scanId = 0;
  try {
    const hdrs = await headers();
    const cookieStore = await cookies();
    const sessionId = cookieStore.get("rd_sid")?.value ?? null;
    scanId = await logScanEvent({
      code: tag.code,
      userAgent: hdrs.get("user-agent"),
      sessionId,
    });
  } catch {
    // Logging failures must never block the customer flow.
  }

  if (business.mode === "direct") {
    try {
      await logGoogleClick({
        code: tag.code,
        scanId: scanId || null,
      });
    } catch {
      // Non-blocking logging.
    }
    const destination = resolveGoogleDestination(business, tag);
    const targetUrl = destination.isExternal
      ? destination.url
      : `${destination.url}?direct=1${scanId ? `&scanId=${scanId}` : ""}`;
    redirect(targetUrl);
  }

  const initials = business.name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-8">
      <div className="w-full max-w-md overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div className="h-2.5 w-full" style={{ backgroundColor: business.brandColor }} />
        <div className="space-y-6 px-6 py-8 sm:px-8">
          <div className="flex flex-col items-center text-center">
            <div
              className="flex h-14 w-14 items-center justify-center rounded-2xl text-lg font-bold text-white shadow-xs"
              style={{ backgroundColor: business.brandColor }}
            >
              {initials || "R"}
            </div>
            <h1 className="mt-4 text-2xl font-bold tracking-tight text-slate-900">
              {business.name}
            </h1>
            <p className="mt-1.5 text-sm text-slate-600">
              How was your experience with us today?
            </p>
          </div>

          <RatingPicker code={tag.code} scanId={scanId} brandColor={business.brandColor} />
        </div>
      </div>

      <p className="mt-6 text-center text-xs text-slate-400">Powered by ReviewDesk</p>
    </main>
  );
}
