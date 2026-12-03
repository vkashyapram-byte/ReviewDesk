"use client";

import Link from "next/link";
import { CheckCircle2, MessageSquareHeart } from "lucide-react";
import { useState } from "react";

interface FeedbackFormProps {
  code: string;
  scanId: number | null;
  rating: number;
  businessName: string;
  brandColor: string;
}

export function FeedbackForm({
  code,
  scanId,
  rating,
  businessName,
  brandColor,
}: FeedbackFormProps) {
  const [message, setMessage] = useState("");
  const [contactName, setContactName] = useState("");
  const [contactInfo, setContactInfo] = useState("");
  const [website, setWebsite] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError(null);

    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code,
          scanId,
          rating,
          message,
          contactName,
          contactInfo,
          website,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setError(data.error ?? "Unable to save feedback.");
        setSubmitting(false);
        return;
      }
      setSubmitted(true);
    } catch {
      setError("Network error while sending feedback.");
      setSubmitting(false);
    }
  }

  if (submitted) {
    return (
      <div className="space-y-4 py-4 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
          <CheckCircle2 className="h-8 w-8" />
        </div>
        <h2 className="text-xl font-semibold text-slate-900">Thank you for telling us</h2>
        <p className="text-sm text-slate-600">
          Your private note has been shared directly with the manager at{" "}
          <span className="font-medium text-slate-900">{businessName}</span>.
        </p>
        <div className="pt-3 flex flex-wrap justify-center gap-2 text-xs">
          <Link
            href={`/r/${code}`}
            className="rounded-lg border border-slate-200 px-3 py-2 font-medium text-slate-700 hover:bg-slate-50"
          >
            Scan Again
          </Link>
          <Link
            href="/dashboard"
            className="rounded-lg bg-slate-900 px-3 py-2 font-medium text-white hover:bg-slate-800"
          >
            View in Dashboard
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 text-sm text-amber-950">
        <MessageSquareHeart className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
        <div>
          <p className="font-medium">
            We received your {rating}-star rating and want to make this right.
          </p>
          <p className="mt-0.5 text-xs text-amber-800">
            Share what went wrong privately with the {businessName} team.
          </p>
        </div>
      </div>

      {/* Honeypot anti-spam field */}
      <input
        type="text"
        name="website"
        tabIndex={-1}
        autoComplete="off"
        value={website}
        onChange={(e) => setWebsite(e.target.value)}
        className="hidden"
        aria-hidden="true"
      />

      <div>
        <label htmlFor="fb-message" className="block text-sm font-medium text-slate-700">
          What could we have done better? <span className="text-red-500">*</span>
        </label>
        <textarea
          id="fb-message"
          required
          minLength={2}
          maxLength={2000}
          rows={4}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Food temperature, wait time, service, ambience..."
          className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="fb-name" className="block text-xs font-medium text-slate-600">
            Your name (optional)
          </label>
          <input
            id="fb-name"
            type="text"
            value={contactName}
            onChange={(e) => setContactName(e.target.value)}
            placeholder="e.g. Priya"
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
          />
        </div>
        <div>
          <label htmlFor="fb-contact" className="block text-xs font-medium text-slate-600">
            Phone or email (optional)
          </label>
          <input
            id="fb-contact"
            type="text"
            value={contactInfo}
            onChange={(e) => setContactInfo(e.target.value)}
            placeholder="So the manager can follow up"
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
          />
        </div>
      </div>

      {error ? (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </div>
      ) : null}

      <button
        type="submit"
        disabled={submitting}
        style={{ backgroundColor: brandColor }}
        className="w-full rounded-xl px-4 py-3 text-sm font-semibold text-white shadow-sm transition hover:opacity-95 disabled:opacity-60"
      >
        {submitting ? "Sending feedback..." : "Send Private Feedback"}
      </button>

      <p className="text-center text-[11px] text-slate-400">
        Contact details are completely optional and stay private with {businessName}.
      </p>
    </form>
  );
}
