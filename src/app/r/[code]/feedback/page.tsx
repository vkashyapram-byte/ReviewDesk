import Link from "next/link";
import { FeedbackForm } from "@/components/feedback-form";
import { getTagWithBusinessByCode } from "@/lib/db/repository";

export const dynamic = "force-dynamic";

export default async function InternalFeedbackPage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ rating?: string; scanId?: string }>;
}) {
  const { code } = await params;
  const query = await searchParams;
  const found = await getTagWithBusinessByCode(code);

  if (!found) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12">
        <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 text-center">
          <h1 className="text-xl font-bold text-slate-900">Link not found</h1>
          <Link
            href="/"
            className="mt-4 inline-block rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
          >
            Back to Home
          </Link>
        </div>
      </main>
    );
  }

  const { tag, business } = found;
  const parsedRating = Number(query.rating);
  const rating =
    Number.isInteger(parsedRating) && parsedRating >= 1 && parsedRating <= 5
      ? parsedRating
      : 2;
  const parsedScanId = Number(query.scanId);
  const scanId = Number.isFinite(parsedScanId) && parsedScanId > 0 ? parsedScanId : null;

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-8">
      <div className="w-full max-w-md overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div className="h-2.5 w-full" style={{ backgroundColor: business.brandColor }} />
        <div className="space-y-5 px-6 py-7 sm:px-8">
          <div className="text-center">
            <h1 className="text-xl font-bold text-slate-900">{business.name}</h1>
          </div>

          <FeedbackForm
            code={tag.code}
            scanId={scanId}
            rating={rating}
            businessName={business.name}
            brandColor={business.brandColor}
          />
        </div>
      </div>
    </main>
  );
}
