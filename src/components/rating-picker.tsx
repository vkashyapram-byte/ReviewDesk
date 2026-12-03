"use client";

import { useRouter } from "next/navigation";
import { Star } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";

interface RatingPickerProps {
  code: string;
  scanId: number;
  brandColor: string;
}

const LABELS: Record<number, string> = {
  1: "Poor — not good at all",
  2: "Below expectations",
  3: "Good experience",
  4: "Great experience",
  5: "Loved it!",
};

export function RatingPicker({ code, scanId, brandColor }: RatingPickerProps) {
  const router = useRouter();
  const [hovered, setHovered] = useState<number>(0);
  const [selected, setSelected] = useState<number>(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const activeStars = hovered || selected;

  async function handleSelect(stars: number) {
    if (submitting) return;
    setSelected(stars);
    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch("/api/rate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, scanId, stars }),
      });

      const data = (await res.json()) as {
        nextUrl?: string;
        isExternal?: boolean;
        error?: string;
      };

      if (!res.ok || !data.nextUrl) {
        setError(data.error ?? "Something went wrong. Please tap again.");
        setSubmitting(false);
        return;
      }

      if (data.isExternal) {
        if (data.nextUrl.startsWith("https://")) {
          window.location.assign(data.nextUrl);
        } else {
          router.push(`/r/${code}/thanks`);
        }
      } else {
        router.push(data.nextUrl);
      }
    } catch {
      setError("Network issue while saving your rating. Please try again.");
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-5">
      <div
        className="flex items-center justify-center gap-2 sm:gap-3"
        role="group"
        aria-label="Rate your experience from 1 to 5 stars"
      >
        {[1, 2, 3, 4, 5].map((star) => {
          const filled = star <= activeStars;
          return (
            <button
              key={star}
              type="button"
              disabled={submitting}
              aria-label={`Rate ${star} out of 5 stars`}
              onMouseEnter={() => setHovered(star)}
              onMouseLeave={() => setHovered(0)}
              onClick={() => handleSelect(star)}
              className={cn(
                "group flex h-14 w-14 items-center justify-center rounded-2xl border transition-all active:scale-95 sm:h-16 sm:w-16",
                filled
                  ? "border-amber-300 bg-amber-50 shadow-sm"
                  : "border-slate-200 bg-slate-50/70 hover:border-amber-200 hover:bg-amber-50/40",
                submitting && "cursor-wait opacity-70"
              )}
            >
              <Star
                className={cn(
                  "h-8 w-8 transition-transform group-hover:scale-110 sm:h-9 sm:w-9",
                  filled ? "fill-amber-400 text-amber-500" : "text-slate-300"
                )}
              />
            </button>
          );
        })}
      </div>

      <p className="min-h-[1.5rem] text-center text-sm font-medium text-slate-600">
        {submitting
          ? "Recording your rating..."
          : activeStars > 0
            ? LABELS[activeStars]
            : "Tap a star to continue"}
      </p>

      {error ? (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-center text-sm text-red-700">
          {error}
        </div>
      ) : null}

      <div className="flex items-center justify-center pt-1">
        <span
          className="inline-block h-1 w-12 rounded-full opacity-80"
          style={{ backgroundColor: brandColor }}
        />
      </div>
    </div>
  );
}
