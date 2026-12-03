import { CheckCircle2, Star } from "lucide-react";
import { getTagWithBusinessByCode } from "@/lib/db/repository";

export const dynamic = "force-dynamic";

export default async function PublicThanksPage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ stars?: string }>;
}) {
  const { code } = await params;
  const query = await searchParams;
  const found = await getTagWithBusinessByCode(code);

  const parsedStars = Number(query.stars);
  const stars =
    Number.isInteger(parsedStars) && parsedStars >= 1 && parsedStars <= 5 ? parsedStars : 5;

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-10">
      <div className="w-full max-w-md overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm">
        <div
          className="h-2.5 w-full"
          style={{ backgroundColor: found?.business.brandColor ?? "#0f172a" }}
        />
        <div className="space-y-4 px-6 py-8 text-center sm:px-8">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
            <CheckCircle2 className="h-8 w-8" />
          </div>
          <h1 className="text-xl font-bold text-slate-900">
            Thank you for rating {found?.business.name ?? "us"}!
          </h1>
          <div className="flex items-center justify-center gap-1">
            {[1, 2, 3, 4, 5].map((i) => (
              <Star
                key={i}
                className={`h-6 w-6 ${
                  i <= stars ? "fill-amber-400 text-amber-500" : "text-slate-200"
                }`}
              />
            ))}
          </div>
          <p className="text-sm text-slate-600">
            Your {stars}-star rating has been recorded. Ask the business administrator to connect
            a Google Place ID or review link to enable direct Google redirects.
          </p>
        </div>
      </div>
    </main>
  );
}
