"use client";

import Link from "next/link";
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Eye,
  MapPin,
  Pencil,
  Plus,
  Printer,
  QrCode,
  Search,
  Trash2,
  UserPlus,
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
import type { GooglePlaceMatch } from "@/lib/google/places";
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
  placeId: string;
  reviewInput: string;
  feedbackEmail: string;
  status: "active" | "inactive";
}

const EMPTY_FORM: BusinessFormState = {
  id: null,
  name: "",
  brandColor: "#0f172a",
  lowRatingThreshold: 2,
  mode: "rate_first",
  placeId: "",
  reviewInput: "",
  feedbackEmail: "",
  status: "active",
};

export function AdminConsole({ initialOverviews }: AdminConsoleProps) {
  const [overviews, setOverviews] = useState<AdminBusinessOverview[]>(initialOverviews);

  // Business modal state
  const [showBizForm, setShowBizForm] = useState(false);
  const [bizForm, setBizForm] = useState<BusinessFormState>(EMPTY_FORM);
  const [bizSaving, setBizSaving] = useState(false);
  const [bizError, setBizError] = useState<string | null>(null);
  const [bizNotice, setBizNotice] = useState<string | null>(null);

  // Google Places search state inside business modal
  const [placeQuery, setPlaceQuery] = useState("");
  const [placeResults, setPlaceResults] = useState<GooglePlaceMatch[]>([]);
  const [placeSearching, setPlaceSearching] = useState(false);
  const [placeNote, setPlaceNote] = useState<string | null>(null);

  // Client assignment modal state
  const [clientModalBiz, setClientModalBiz] = useState<Business | null>(null);
  const [clientEmail, setClientEmail] = useState("");
  const [clientName, setClientName] = useState("");
  const [clientPassword, setClientPassword] = useState("");
  const [clientSaving, setClientSaving] = useState(false);
  const [clientMessage, setClientMessage] = useState<string | null>(null);
  const [clientError, setClientError] = useState<string | null>(null);

  // QR Code Generator state
  const [qrBusinessId, setQrBusinessId] = useState<string>(
    initialOverviews[0]?.business.id ?? ""
  );
  const [qrFg, setQrFg] = useState<string>("#0f172a");
  const [qrBg, setQrBg] = useState<string>("#ffffff");
  const [qrSize, setQrSize] = useState<number>(1024);
  const [qrCaption, setQrCaption] = useState<string>("Scan or tap to review us on Google");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const origin = typeof window !== "undefined" ? window.location.origin : "";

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

  const selectedQrOverview =
    overviews.find((o) => o.business.id === qrBusinessId) ?? overviews[0] ?? null;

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
    setBizNotice(null);
    setPlaceQuery("");
    setPlaceResults([]);
    setPlaceNote(null);
    setShowBizForm(true);
  }

  function openEditBusiness(biz: Business) {
    setBizForm({
      id: biz.id,
      name: biz.name,
      brandColor: biz.brandColor,
      lowRatingThreshold: biz.lowRatingThreshold,
      mode: biz.mode,
      placeId: biz.placeId ?? "",
      reviewInput: biz.reviewUrl ?? biz.placeId ?? "",
      feedbackEmail: biz.feedbackEmail ?? "",
      status: biz.status,
    });
    setBizError(null);
    setBizNotice(null);
    setPlaceQuery(biz.name);
    setPlaceResults([]);
    setPlaceNote(null);
    setShowBizForm(true);
  }

  async function searchPlaces() {
    if (placeQuery.trim().length < 2) return;
    setPlaceSearching(true);
    setPlaceNote(null);
    try {
      const res = await fetch(
        `/api/admin/places/search?q=${encodeURIComponent(placeQuery.trim())}`
      );
      const data = (await res.json()) as {
        configured: boolean;
        results: GooglePlaceMatch[];
        error: string | null;
      };
      setPlaceResults(data.results ?? []);
      if (data.error) {
        setPlaceNote(data.error);
      } else if ((data.results ?? []).length === 0) {
        setPlaceNote("No matching Google Places found.");
      }
    } catch {
      setPlaceNote("Failed to query Google Places.");
    } finally {
      setPlaceSearching(false);
    }
  }

  function applyPlaceMatch(place: GooglePlaceMatch) {
    setBizForm((prev) => ({
      ...prev,
      name: prev.name.trim() ? prev.name : place.name,
      placeId: place.placeId,
      reviewInput: place.reviewUrl,
    }));
    setPlaceResults([]);
    setPlaceNote(`Selected ${place.name} (${place.placeId})`);
  }

  async function submitBusinessForm(e: React.FormEvent) {
    e.preventDefault();
    setBizSaving(true);
    setBizError(null);
    setBizNotice(null);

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
          placeId: bizForm.placeId || null,
          reviewInput: bizForm.reviewInput || null,
          feedbackEmail: bizForm.feedbackEmail || null,
          status: bizForm.status,
        }),
      });

      const data = (await res.json()) as {
        business?: Business;
        warning?: string | null;
        error?: string;
      };
      if (!res.ok || !data.business) {
        setBizError(data.error ?? "Failed to save business.");
        setBizSaving(false);
        return;
      }

      await refreshBusinesses();
      setQrBusinessId(data.business.id);
      if (data.warning) {
        setBizNotice(data.warning);
      }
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

  function openQrGenerator(business: Business) {
    setQrBusinessId(business.id);
    setQrFg(business.brandColor || "#0f172a");
    document.getElementById("qr-generator-studio")?.scrollIntoView({ behavior: "smooth" });
  }

  async function submitClientAssign(e: React.FormEvent) {
    e.preventDefault();
    if (!clientModalBiz) return;
    setClientSaving(true);
    setClientError(null);
    setClientMessage(null);

    try {
      const res = await fetch("/api/admin/clients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          businessId: clientModalBiz.id,
          email: clientEmail,
          name: clientName || undefined,
          password: clientPassword || undefined,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        linkedExisting?: boolean;
        createdUser?: boolean;
        invited?: boolean;
        email?: string;
        error?: string;
      };
      if (!res.ok) {
        setClientError(data.error ?? "Failed to assign client.");
        setClientSaving(false);
        return;
      }
      await refreshBusinesses();
      setClientMessage(
        data.createdUser
          ? `Created client account ${data.email} and assigned to ${clientModalBiz.name}.`
          : data.invited
            ? `Saved pending invite for ${data.email}. They will auto-link to ${clientModalBiz.name} upon Email or Google sign-up.`
            : `Assigned ${data.email} to ${clientModalBiz.name}.`
      );
      setClientPassword("");
    } catch {
      setClientError("Network error while assigning client.");
    } finally {
      setClientSaving(false);
    }
  }

  async function removeBusiness(business: Business) {
    if (
      !window.confirm(
        `Delete "${business.name}" and all its links, ratings, scans, and feedback? This cannot be undone.`
      )
    ) {
      return;
    }
    const res = await fetch(`/api/admin/businesses/${business.id}`, {
      method: "DELETE",
    });
    if (res.ok) {
      await refreshBusinesses();
    }
  }

  const qrQueryParams = new URLSearchParams({
    size: String(qrSize),
    fg: qrFg,
    bg: qrBg,
  });

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4 print:hidden">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Admin Console</h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage businesses, Google review destinations, client access, and QR/NFC links.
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

      {bizNotice ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900 print:hidden">
          {bizNotice}
        </div>
      ) : null}

      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 print:hidden">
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
          <div className="text-xs font-medium text-slate-500">Routed to Google</div>
          <div className="mt-2 text-2xl font-bold text-emerald-700">{totals.googleRoutes}</div>
          <div className="mt-1 text-xs text-slate-500">3–5★ positive flow</div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="text-xs font-medium text-slate-500">Internal Feedback</div>
          <div className="mt-2 text-2xl font-bold text-amber-700">{totals.internalFeedback}</div>
          <div className="mt-1 text-xs text-slate-500">Private manager inbox</div>
        </div>
      </div>

      {/* Businesses Table */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs print:hidden">
        <div className="border-b border-slate-100 px-6 py-4">
          <h2 className="text-base font-semibold text-slate-900">Businesses & Google Links</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs font-medium text-slate-500">
              <tr>
                <th className="px-6 py-3">Business</th>
                <th className="px-4 py-3">Google Destination</th>
                <th className="px-4 py-3">Shared Link (QR & NFC)</th>
                <th className="px-4 py-3">Routing</th>
                <th className="px-4 py-3">Scans / ★</th>
                <th className="px-6 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {overviews.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-10 text-center text-sm text-slate-500">
                    No businesses created yet. Click &ldquo;+ Add Business&rdquo; above to set up
                    your first venue, Google link, and QR code.
                  </td>
                </tr>
              ) : null}
              {overviews.map((row) => {
                const { business, primaryTag } = row;
                const googleConnected = Boolean(business.reviewUrl || business.placeId);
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
                            {row.ownerEmail ?? "No client assigned"} ·{" "}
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

                    <td className="px-4 py-4 text-xs">
                      {googleConnected ? (
                        <div className="space-y-0.5">
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-700 ring-1 ring-emerald-200">
                            <MapPin className="h-3 w-3" />
                            Connected
                          </span>
                          {business.placeId ? (
                            <div className="max-w-[160px] truncate font-mono text-[11px] text-slate-500">
                              {business.placeId}
                            </div>
                          ) : null}
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => openEditBusiness(business)}
                          className="rounded-full bg-amber-50 px-2.5 py-0.5 font-semibold text-amber-800 ring-1 ring-amber-200 hover:bg-amber-100"
                        >
                          Connect Google
                        </button>
                      )}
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
                            Open <ExternalLink className="h-3 w-3" />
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

                    <td className="px-4 py-4 text-xs text-slate-700">
                      <div className="font-semibold text-slate-900">{row.totalScans} scans</div>
                      <div>
                        {row.averageRating !== null ? `${row.averageRating.toFixed(1)} avg` : "—"} ·{" "}
                        <span className="text-emerald-700">{row.googleRoutes}G</span> /{" "}
                        <span className="text-amber-700">{row.internalFeedbackCount}I</span>
                      </div>
                    </td>

                    <td className="px-6 py-4">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => openQrGenerator(business)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                        >
                          <QrCode className="h-3.5 w-3.5" />
                          QR
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setClientModalBiz(business);
                            setClientEmail(row.ownerEmail ?? "");
                            setClientName("");
                            setClientPassword("");
                            setClientError(null);
                            setClientMessage(null);
                          }}
                          title="Assign or create client login"
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                        >
                          <UserPlus className="h-3.5 w-3.5" />
                          Client
                        </button>
                        <Link
                          href={`/dashboard?businessId=${encodeURIComponent(business.id)}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Stats
                        </Link>
                        <button
                          type="button"
                          onClick={() => openEditBusiness(business)}
                          title="Edit business"
                          className="inline-flex items-center rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeBusiness(business)}
                          title="Delete business"
                          className="inline-flex items-center rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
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

      {/* QR Code Generator Studio */}
      {selectedQrOverview?.primaryTag ? (
        <section
          id="qr-generator-studio"
          className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs print:border-0 print:shadow-none print:p-0"
        >
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4 print:hidden">
            <div>
              <h2 className="text-base font-semibold text-slate-900">QR Code Generator</h2>
              <p className="text-xs text-slate-500">
                Customize, download (PNG / SVG), or print a table-tent card. Encodes the shared
                QR/NFC URL with Level H error correction.
              </p>
            </div>
            <select
              value={selectedQrOverview.business.id}
              aria-label="Select business for QR generator"
              onChange={(e) => {
                const biz = overviews.find((o) => o.business.id === e.target.value)?.business;
                setQrBusinessId(e.target.value);
                if (biz) setQrFg(biz.brandColor || "#0f172a");
              }}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-800"
            >
              {overviews.map((o) => (
                <option key={o.business.id} value={o.business.id}>
                  {o.business.name}
                </option>
              ))}
            </select>
          </div>

          <div className="mt-6 grid gap-8 lg:grid-cols-2">
            {/* Controls */}
            <div className="space-y-4 print:hidden">
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Shared Target URL (QR & NFC)
                </label>
                <div className="mt-1 flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={`${origin}/r/${selectedQrOverview.primaryTag.code}`}
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-xs text-slate-700"
                  />
                  <button
                    type="button"
                    onClick={() => copyTagUrl(selectedQrOverview.primaryTag!)}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    {copiedId === selectedQrOverview.primaryTag.id ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-600" />
                        Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        Copy
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700">QR Color</label>
                  <div className="mt-1 flex items-center gap-2">
                    <input
                      type="color"
                      value={qrFg}
                      onChange={(e) => setQrFg(e.target.value)}
                      className="h-9 w-11 cursor-pointer rounded border border-slate-300 bg-white p-0.5"
                    />
                    <input
                      type="text"
                      value={qrFg}
                      onChange={(e) => setQrFg(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-2.5 py-2 font-mono text-xs"
                    />
                  </div>
                  <div className="mt-1.5 flex gap-2 text-[11px]">
                    <button
                      type="button"
                      onClick={() =>
                        setQrFg(selectedQrOverview.business.brandColor || "#0f172a")
                      }
                      className="text-slate-600 underline hover:text-slate-900"
                    >
                      Brand color
                    </button>
                    <button
                      type="button"
                      onClick={() => setQrFg("#0f172a")}
                      className="text-slate-600 underline hover:text-slate-900"
                    >
                      Classic dark
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Background Color
                  </label>
                  <div className="mt-1 flex items-center gap-2">
                    <input
                      type="color"
                      value={qrBg}
                      onChange={(e) => setQrBg(e.target.value)}
                      className="h-9 w-11 cursor-pointer rounded border border-slate-300 bg-white p-0.5"
                    />
                    <input
                      type="text"
                      value={qrBg}
                      onChange={(e) => setQrBg(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-2.5 py-2 font-mono text-xs"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700">Export Size</label>
                  <select
                    value={qrSize}
                    onChange={(e) => setQrSize(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value={512}>512 × 512 px</option>
                    <option value={1024}>1024 × 1024 px (Print)</option>
                    <option value={2048}>2048 × 2048 px (Poster)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700">Card Caption</label>
                  <input
                    type="text"
                    value={qrCaption}
                    onChange={(e) => setQrCaption(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-2 pt-2">
                <a
                  href={`/api/admin/tags/${selectedQrOverview.primaryTag.id}/qr?fmt=png&download=1&${qrQueryParams.toString()}`}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  <Download className="h-4 w-4" />
                  Download PNG
                </a>
                <a
                  href={`/api/admin/tags/${selectedQrOverview.primaryTag.id}/qr?fmt=svg&download=1&${qrQueryParams.toString()}`}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Download className="h-4 w-4" />
                  Download SVG
                </a>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Printer className="h-4 w-4" />
                  Print Card
                </button>
              </div>

              <p className="text-[11px] text-slate-500">
                Minimum recommended print size: 2.5 cm × 2.5 cm. Quiet zone (4 modules) and error
                correction Level H are applied automatically.
              </p>
            </div>

            {/* Print-ready Table Tent / Standee Card Preview */}
            <div className="flex items-center justify-center rounded-2xl bg-slate-100 p-6 print:bg-white print:p-0">
              <div className="w-full max-w-xs overflow-hidden rounded-3xl border border-slate-200 bg-white text-center shadow-sm print:shadow-none">
                <div
                  className="h-3 w-full"
                  style={{ backgroundColor: selectedQrOverview.business.brandColor }}
                />
                <div className="space-y-4 px-6 py-7">
                  <div>
                    <div className="text-lg font-bold text-slate-900">
                      {selectedQrOverview.business.name}
                    </div>
                    <div className="mt-1 text-xs font-medium text-slate-500">{qrCaption}</div>
                  </div>
                  <div className="mx-auto flex w-fit justify-center rounded-2xl border border-slate-200 bg-white p-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={`/api/admin/tags/${selectedQrOverview.primaryTag.id}/qr?fmt=svg&${qrQueryParams.toString()}`}
                      alt={`QR code for ${selectedQrOverview.business.name}`}
                      className="h-48 w-48"
                    />
                  </div>
                  <div className="font-mono text-[11px] text-slate-400">
                    /r/{selectedQrOverview.primaryTag.code}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      ) : null}

      {/* Create/Edit Business Modal with Google Places Integration */}
      {showBizForm ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 print:hidden">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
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

            <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2.5">
              <label className="block text-xs font-semibold text-slate-700">
                Find on Google Business / Places
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={placeQuery}
                  onChange={(e) => setPlaceQuery(e.target.value)}
                  placeholder="Search restaurant name + city..."
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                />
                <button
                  type="button"
                  disabled={placeSearching}
                  onClick={searchPlaces}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                >
                  <Search className="h-3.5 w-3.5" />
                  {placeSearching ? "Searching..." : "Search"}
                </button>
              </div>
              {placeNote ? <p className="text-[11px] text-slate-600">{placeNote}</p> : null}
              {placeResults.length > 0 ? (
                <div className="max-h-40 divide-y divide-slate-200 overflow-y-auto rounded-lg border border-slate-200 bg-white">
                  {placeResults.map((place) => (
                    <button
                      key={place.placeId}
                      type="button"
                      onClick={() => applyPlaceMatch(place)}
                      className="w-full px-3 py-2 text-left text-xs hover:bg-slate-50"
                    >
                      <div className="font-semibold text-slate-900">{place.name}</div>
                      <div className="text-slate-500">{place.address}</div>
                    </button>
                  ))}
                </div>
              ) : null}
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

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Google Place ID or Google Review Link
                </label>
                <input
                  type="text"
                  value={bizForm.reviewInput}
                  onChange={(e) =>
                    setBizForm({ ...bizForm, reviewInput: e.target.value, placeId: "" })
                  }
                  placeholder="ChIJ... or https://search.google.com/local/writereview?placeid=... or https://g.page/r/..."
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
                />
                <p className="mt-1 text-[11px] text-slate-500">
                  3–5★ ratings will redirect straight to this Google review destination.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700">Flow Mode</label>
                  <select
                    value={bizForm.mode}
                    onChange={(e) =>
                      setBizForm({ ...bizForm, mode: e.target.value as BusinessMode })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  >
                    <option value="rate_first">Rate-First (5 stars)</option>
                    <option value="direct">Direct Google Redirect</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Internal Feedback Threshold
                  </label>
                  <select
                    value={bizForm.lowRatingThreshold}
                    onChange={(e) =>
                      setBizForm({
                        ...bizForm,
                        lowRatingThreshold: Number(e.target.value),
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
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

      {/* Assign / Create Client Modal */}
      {clientModalBiz ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 print:hidden">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-semibold text-slate-900">
                Client Access — {clientModalBiz.name}
              </h3>
              <button
                type="button"
                onClick={() => setClientModalBiz(null)}
                className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={submitClientAssign} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700">Client Email</label>
                <input
                  type="email"
                  required
                  value={clientEmail}
                  onChange={(e) => setClientEmail(e.target.value)}
                  placeholder="owner@restaurant.com"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Name (for new accounts)
                </label>
                <input
                  type="text"
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  placeholder="Owner name"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Initial Password (optional — leave blank to invite for Client Sign Up / Google)
                </label>
                <input
                  type="password"
                  minLength={8}
                  value={clientPassword}
                  onChange={(e) => setClientPassword(e.target.value)}
                  placeholder="Leave blank to invite, or min 8 chars"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              {clientError ? (
                <div className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
                  {clientError}
                </div>
              ) : null}
              {clientMessage ? (
                <div className="rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                  {clientMessage}
                </div>
              ) : null}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setClientModalBiz(null)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={clientSaving}
                  className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                >
                  {clientSaving ? "Saving..." : "Assign Client"}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
