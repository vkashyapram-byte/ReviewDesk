import Link from "next/link";
import { BarChart3, CheckCircle2, ExternalLink, MapPin, Star } from "lucide-react";
import { getTagWithBusinessByCode } from "@/lib/db/repository";

export const dynamic = "force-dynamic";

export default async function SimulatedGoogleReviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ stars?: string; direct?: string }>;
}) {
  const { code } = await params;
  const query = await searchParams;
  const found = await getTagWithBusinessByCode(code);

  const parsedStars = Number(query.stars);
  const stars =
    Number.isInteger(parsedStars) && parsedStars >= 1 && parsedStars <= 5 ? parsedStars : 5;
  const isDirect = query.direct === "1";

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-slate-100 px-4 py-10">
      <div className="w-full max-w-md space-y-4">
        <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-xs text-blue-900">
          <span className="font-semibold">Simulated Google Review Page (Demo):</span> No live
          Google API is connected yet. Your rating and redirect were logged to ReviewDesk.
        </div>

        <div className="overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/60 px-6 py-4">
            <div className="flex items-center gap-2">
              <MapPin className="h-5 w-5 text-blue-600" />
              <span className="text-sm font-semibold text-slate-800">Google Reviews (Demo)</span>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Logged in Website
            </span>
          </div>

          <div className="space-y-5 p-6">
            <div>
              <h1 className="text-xl font-bold text-slate-900">
                {found?.business.name ?? "Demo Business"}
              </h1>
              <p className="mt-0.5 text-xs text-slate-500">
                {isDirect ? "Direct mode redirect" : `Rated ${stars} out of 5 stars`}
              </p>
            </div>

            {!isDirect ? (
              <div className="flex items-center gap-1.5">
                {[1, 2, 3, 4, 5].map((i) => (
                  <Star
                    key={i}
                    className={`h-6 w-6 ${
                      i <= stars ? "fill-amber-400 text-amber-500" : "text-slate-200"
                    }`}
                  />
                ))}
              </div>
            ) : null}

            <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-4 text-sm text-slate-600">
              In production, customers giving <strong>3–5 stars</strong> land directly on Google&apos;s
              official review composer for this Place ID
              {found?.business.placeId ? (
                <>
                  {" "}
                  (<code className="text-xs">{found.business.placeId}</code>)
                </>
              ) : null}
              .
            </div>

            {found?.business.reviewUrl ? (
              <a
                href={found.business.reviewUrl}
                target="_blank"
                rel="noreferrer"
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Preview Configured Google Review URL
              </a>
            ) : null}

            <div className="flex flex-wrap gap-2 pt-2">
              <Link
                href="/dashboard"
                className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800"
              >
                <BarChart3 className="h-4 w-4" />
                See in Dashboard
              </Link>
              <Link
                href={`/r/${code}`}
                className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Scan Again
              </Link>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
