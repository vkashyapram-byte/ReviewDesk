"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Eye,
  Pencil,
  Plus,
  QrCode,
  X,
} from "lucide-react";
import { useState } from "react";
import type {
  AdminBusinessOverview,
  Business,
  BusinessMode,
  Tag,
  TagStatus,
} from "@/lib/db/types";
import { cn } from "@/lib/utils";

interface AdminConsoleProps {
  initialOverviews: AdminBusinessOverview[];
}

interface BusinessFormState {
  id: string | null;
  name: string;
  brandColor: string;
  lowRatingThreshold: number;
  mode: BusinessMode;
  reviewUrl: string;
  useExternalReviewUrl: boolean;
  feedbackEmail: string;
  status: "active" | "inactive";
}

const EMPTY_FORM: BusinessFormState = {
  id: null,
  name: "",
  brandColor: "#0f172a",
  lowRatingThreshold: 2,
  mode: "rate_first",
  reviewUrl: "",
  useExternalReviewUrl: false,
  feedbackEmail: "",
  status: "active",
};

export function AdminConsole({ initialOverviews }: AdminConsoleProps) {
  const router = useRouter();
  const [overviews, setOverviews] = useState<AdminBusinessOverview[]>(initialOverviews);

  // Business modal state
  const [showBizForm, setShowBizForm] = useState(false);
  const [bizForm, setBizForm] = useState<BusinessFormState>(EMPTY_FORM);
  const [bizSaving, setBizSaving] = useState(false);
  const [bizError, setBizError] = useState<string | null>(null);

  // Copy & QR Preview state
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [previewItem, setPreviewItem] = useState<{
    businessName: string;
    tag: Tag;
  } | null>(null);

  const totals = overviews.reduce(
    (acc, o) => ({
      businesses: acc.businesses + 1,
      activeBusinesses: acc.activeBusinesses + (o.business.status === "active" ? 1 : 0),
      scans: acc.scans + o.totalScans,
      ratings: acc.ratings + o.totalRatings,
      googleRoutes: acc.googleRoutes + o.googleRoutes,
      internalFeedback: acc.internalFeedback + o.internalFeedbackCount,
    }),
    {
      businesses: 0,
      activeBusinesses: 0,
      scans: 0,
      ratings: 0,
      googleRoutes: 0,
      internalFeedback: 0,
    }
  );

  async function refreshBusinesses() {
    const res = await fetch("/api/admin/businesses");
    if (res.ok) {
      const data = (await res.json()) as { businesses: AdminBusinessOverview[] };
      setOverviews(data.businesses);
    }
  }

  function openCreateBusiness() {
    setBizForm(EMPTY_FORM);
    setBizError(null);
    setShowBizForm(true);
  }

  function openEditBusiness(biz: Business) {
    setBizForm({
      id: biz.id,
      name: biz.name,
      brandColor: biz.brandColor,
      lowRatingThreshold: biz.lowRatingThreshold,
      mode: biz.mode,
      reviewUrl: biz.reviewUrl ?? "",
      useExternalReviewUrl: biz.useExternalReviewUrl,
      feedbackEmail: biz.feedbackEmail ?? "",
      status: biz.status,
    });
    setBizError(null);
    setShowBizForm(true);
  }

  async function submitBusinessForm(e: React.FormEvent) {
    e.preventDefault();
    setBizSaving(true);
    setBizError(null);

    try {
      const isEdit = Boolean(bizForm.id);
      const url = isEdit
        ? `/api/admin/businesses/${bizForm.id}`
        : "/api/admin/businesses";
      const method = isEdit ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: bizForm.name,
          brandColor: bizForm.brandColor,
          lowRatingThreshold: Number(bizForm.lowRatingThreshold),
          mode: bizForm.mode,
          reviewUrl: bizForm.reviewUrl || null,
          useExternalReviewUrl: bizForm.useExternalReviewUrl,
          feedbackEmail: bizForm.feedbackEmail || null,
          status: bizForm.status,
        }),
      });

      const data = (await res.json()) as { business?: Business; error?: string };
      if (!res.ok || !data.business) {
        setBizError(data.error ?? "Failed to save business.");
        setBizSaving(false);
        return;
      }

      await refreshBusinesses();
      setShowBizForm(false);
    } catch {
      setBizError("Network error while saving business.");
    } finally {
      setBizSaving(false);
    }
  }

  async function updateLinkStatus(tag: Tag, status: TagStatus) {
    const res = await fetch(`/api/admin/tags/${tag.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      await refreshBusinesses();
    }
  }

  async function copyTagUrl(tag: Tag) {
    const url = `${window.location.origin}/r/${tag.code}`;
    await navigator.clipboard.writeText(url);
    setCopiedId(tag.id);
    setTimeout(() => setCopiedId((prev) => (prev === tag.id ? null : prev)), 1800);
  }

  async function openClientDashboard(businessId: string) {
    await fetch("/api/auth/switch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ viewAsBusinessId: businessId }),
    });
    router.push("/dashboard");
    router.refresh();
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Admin Console</h1>
          <p className="mt-1 text-sm text-slate-500">
            Each business has one shared review link and QR code for both QR prints and NFC cards.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateBusiness}
          className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-slate-800"
        >
          <Plus className="h-4 w-4" />
          New Business
        </button>
      </div>

      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="text-xs font-medium text-slate-500">Businesses</div>
          <div className="mt-2 text-2xl font-bold text-slate-900">{totals.businesses}</div>
          <div className="mt-1 text-xs text-slate-500">{totals.activeBusinesses} active</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="text-xs font-medium text-slate-500">Total Scans</div>
          <div className="mt-2 text-2xl font-bold text-slate-900">{totals.scans}</div>
          <div className="mt-1 text-xs text-slate-500">{totals.ratings} ratings submitted</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="text-xs font-medium text-slate-500">Routed to Google (3–5★)</div>
          <div className="mt-2 text-2xl font-bold text-emerald-700">{totals.googleRoutes}</div>
          <div className="mt-1 text-xs text-slate-500">Shown in dashboard</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="text-xs font-medium text-slate-500">Internal Feedback (1–2★)</div>
          <div className="mt-2 text-2xl font-bold text-amber-700">{totals.internalFeedback}</div>
          <div className="mt-1 text-xs text-slate-500">Private manager inbox</div>
        </div>
      </div>

      {/* Businesses + Single QR/NFC Link Table */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="border-b border-slate-100 px-6 py-4">
          <h2 className="text-base font-semibold text-slate-900">Businesses & Review Links</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs font-medium text-slate-500">
              <tr>
                <th className="px-6 py-3">Business</th>
                <th className="px-4 py-3">Shared Link (QR & NFC)</th>
                <th className="px-4 py-3">Routing</th>
                <th className="px-4 py-3">Scans</th>
                <th className="px-4 py-3">3–5★ Google</th>
                <th className="px-4 py-3">1–2★ Internal</th>
                <th className="px-4 py-3">Avg ★</th>
                <th className="px-6 py-3 text-right">QR & Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {overviews.map((row) => {
                const { business, primaryTag } = row;
                return (
                  <tr key={business.id} className="transition hover:bg-slate-50/70">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <span
                          className="h-3.5 w-3.5 shrink-0 rounded-full"
                          style={{ backgroundColor: business.brandColor }}
                        />
                        <div>
                          <div className="font-medium text-slate-900">{business.name}</div>
                          <div className="text-xs text-slate-500">
                            {row.ownerEmail ?? "Local client"} ·{" "}
                            <span
                              className={
                                business.status === "active"
                                  ? "text-emerald-700"
                                  : "text-slate-400"
                              }
                            >
                              {business.status}
                            </span>
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="px-4 py-4">
                      {primaryTag ? (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <code className="rounded bg-slate-100 px-2 py-0.5 text-xs text-slate-800">
                            /r/{primaryTag.code}
                          </code>
                          <button
                            type="button"
                            onClick={() => copyTagUrl(primaryTag)}
                            className="inline-flex items-center gap-1 rounded border border-slate-200 px-2 py-0.5 text-xs text-slate-600 hover:bg-slate-50"
                          >
                            {copiedId === primaryTag.id ? (
                              <>
                                <Check className="h-3 w-3 text-emerald-600" />
                                Copied
                              </>
                            ) : (
                              <>
                                <Copy className="h-3 w-3" />
                                Copy
                              </>
                            )}
                          </button>
                          <Link
                            href={`/r/${primaryTag.code}`}
                            target="_blank"
                            className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900"
                          >
                            Test <ExternalLink className="h-3 w-3" />
                          </Link>
                          <select
                            value={primaryTag.status}
                            aria-label={`Link status for ${business.name}`}
                            onChange={(e) =>
                              updateLinkStatus(primaryTag, e.target.value as TagStatus)
                            }
                            className={cn(
                              "rounded-md border px-1.5 py-0.5 text-[11px] font-medium focus:outline-none",
                              primaryTag.status === "active"
                                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                                : "border-amber-200 bg-amber-50 text-amber-800"
                            )}
                          >
                            <option value="active">Active</option>
                            <option value="paused">Paused</option>
                          </select>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                    </td>

                    <td className="px-4 py-4 text-xs text-slate-600">
                      <div className="font-medium text-slate-800">
                        {business.mode === "rate_first" ? "Rate-First" : "Direct"}
                      </div>
                      <div>≤ {business.lowRatingThreshold}★ internal</div>
                    </td>
                    <td className="px-4 py-4 font-medium text-slate-900">{row.totalScans}</td>
                    <td className="px-4 py-4 font-medium text-emerald-700">{row.googleRoutes}</td>
                    <td className="px-4 py-4 font-medium text-amber-700">
                      {row.internalFeedbackCount}
                      {row.unreadFeedbackCount > 0 ? (
                        <span className="ml-1.5 rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-semibold text-amber-800">
                          {row.unreadFeedbackCount} new
                        </span>
                      ) : null}
                    </td>
                    <td className="px-4 py-4 text-slate-700">
                      {row.averageRating !== null ? row.averageRating.toFixed(1) : "—"}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center justify-end gap-1.5">
                        {primaryTag ? (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                setPreviewItem({ businessName: business.name, tag: primaryTag })
                              }
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                            >
                              <QrCode className="h-3.5 w-3.5" />
                              QR
                            </button>
                            <a
                              href={`/api/admin/tags/${primaryTag.id}/qr?fmt=png&download=1`}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                            >
                              PNG
                            </a>
                            <a
                              href={`/api/admin/tags/${primaryTag.id}/qr?fmt=svg&download=1`}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                            >
                              SVG
                            </a>
                          </>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => openClientDashboard(business.id)}
                          title="View Client Dashboard"
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Dashboard
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditBusiness(business)}
                          title="Edit business"
                          className="inline-flex items-center rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Create/Edit Business Modal */}
      {showBizForm ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-lg font-semibold text-slate-900">
                {bizForm.id ? "Edit Business" : "Create Business"}
              </h3>
              <button
                type="button"
                onClick={() => setShowBizForm(false)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={submitBusinessForm} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700">Business Name</label>
                <input
                  type="text"
                  required
                  value={bizForm.name}
                  onChange={(e) => setBizForm({ ...bizForm, name: e.target.value })}
                  placeholder="e.g. Coastal Curry House"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700">Flow Mode</label>
                  <select
                    value={bizForm.mode}
                    onChange={(e) =>
                      setBizForm({ ...bizForm, mode: e.target.value as BusinessMode })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                  >
                    <option value="rate_first">Rate-First (5 stars)</option>
                    <option value="direct">Direct Redirect</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Internal Feedback Threshold (≤ stars)
                  </label>
                  <select
                    value={bizForm.lowRatingThreshold}
                    onChange={(e) =>
                      setBizForm({
                        ...bizForm,
                        lowRatingThreshold: Number(e.target.value),
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                  >
                    <option value={1}>1★ internal · 2–5★ Google</option>
                    <option value={2}>1–2★ internal · 3–5★ Google</option>
                    <option value={3}>1–3★ internal · 4–5★ Google</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700">Brand Color</label>
                  <div className="mt-1 flex items-center gap-2">
                    <input
                      type="color"
                      value={bizForm.brandColor}
                      onChange={(e) => setBizForm({ ...bizForm, brandColor: e.target.value })}
                      className="h-9 w-12 cursor-pointer rounded border border-slate-300 bg-white p-0.5"
                    />
                    <input
                      type="text"
                      value={bizForm.brandColor}
                      onChange={(e) => setBizForm({ ...bizForm, brandColor: e.target.value })}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700">Status</label>
                  <select
                    value={bizForm.status}
                    onChange={(e) =>
                      setBizForm({
                        ...bizForm,
                        status: e.target.value as "active" | "inactive",
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Google Review URL (optional, for future live integration)
                </label>
                <input
                  type="url"
                  value={bizForm.reviewUrl}
                  onChange={(e) => setBizForm({ ...bizForm, reviewUrl: e.target.value })}
                  placeholder="https://search.google.com/local/writereview?placeid=..."
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <label className="mt-2 flex items-center gap-2 text-xs text-slate-600">
                  <input
                    type="checkbox"
                    checked={bizForm.useExternalReviewUrl}
                    onChange={(e) =>
                      setBizForm({ ...bizForm, useExternalReviewUrl: e.target.checked })
                    }
                    className="rounded border-slate-300"
                  />
                  Redirect 3–5★ directly to external URL instead of built-in Google demo page
                </label>
              </div>

              {bizError ? (
                <div className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
                  {bizError}
                </div>
              ) : null}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowBizForm(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={bizSaving}
                  className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                >
                  {bizSaving ? "Saving..." : "Save Business"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* QR Preview Modal */}
      {previewItem ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 text-center shadow-xl">
            <div className="flex items-center justify-between pb-2">
              <h3 className="text-base font-semibold text-slate-900">
                {previewItem.businessName}
              </h3>
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="my-4 flex justify-center rounded-xl border border-slate-200 bg-white p-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`/api/admin/tags/${previewItem.tag.id}/qr?fmt=svg`}
                alt={`QR code for ${previewItem.businessName}`}
                className="h-56 w-56"
              />
            </div>
            <p className="text-xs text-slate-500">
              Level H error correction · Minimum recommended print size: 2.5 cm × 2.5 cm.
              Encodes <code className="font-mono">/r/{previewItem.tag.code}</code> (same URL for
              NFC).
            </p>
            <div className="mt-4 flex justify-center gap-2">
              <a
                href={`/api/admin/tags/${previewItem.tag.id}/qr?fmt=png&download=1`}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                <Download className="h-3.5 w-3.5" />
                Download PNG
              </a>
              <a
                href={`/api/admin/tags/${previewItem.tag.id}/qr?fmt=svg&download=1`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5" />
                Download SVG
              </a>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
