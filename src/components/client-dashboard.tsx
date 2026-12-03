"use client";

import { Download, MessageSquareWarning, Star, TrendingUp } from "lucide-react";
import { useState, useSyncExternalStore } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type {
  Business,
  DashboardStats,
  FeedbackStatus,
  StatsRange,
} from "@/lib/db/types";
import { cn, formatDateTime, formatShortDate } from "@/lib/utils";

interface ClientDashboardProps {
  businesses: Business[];
  initialStats: DashboardStats;
}

type FeedFilter = "all" | "google" | "internal" | "unread";

export function ClientDashboard({
  businesses,
  initialStats,
}: ClientDashboardProps) {
  const [stats, setStats] = useState<DashboardStats>(initialStats);
  const [selectedBusinessId, setSelectedBusinessId] = useState<string>(
    initialStats.business.id
  );
  const [range, setRange] = useState<StatsRange>(initialStats.range);
  const [feedFilter, setFeedFilter] = useState<FeedFilter>("all");
  const [loading, setLoading] = useState(false);
  const chartsReady = useSyncExternalStore(
    () => () => {},
    () => true,
    () => false
  );

  async function fetchStats(businessId: string, nextRange: StatsRange) {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/client/stats?businessId=${encodeURIComponent(businessId)}&range=${nextRange}`
      );
      if (res.ok) {
        const data = (await res.json()) as { stats: DashboardStats };
        setStats(data.stats);
      }
    } finally {
      setLoading(false);
    }
  }

  function handleBusinessChange(nextId: string) {
    setSelectedBusinessId(nextId);
    void fetchStats(nextId, range);
  }

  function handleRangeChange(nextRange: StatsRange) {
    setRange(nextRange);
    void fetchStats(selectedBusinessId, nextRange);
  }

  async function updateFeedbackStatus(feedbackId: number, status: FeedbackStatus) {
    const res = await fetch(`/api/client/feedback/${feedbackId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    if (res.ok) {
      await fetchStats(selectedBusinessId, range);
    }
  }

  const filteredFeed = stats.ratingsFeed.filter((item) => {
    if (feedFilter === "google") return item.routedTo === "google";
    if (feedFilter === "internal") return item.routedTo === "internal";
    if (feedFilter === "unread") return item.feedbackStatus === "new";
    return true;
  });

  const { summary, business } = stats;

  return (
    <div className="space-y-8">
      {/* Header & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span
            className="h-10 w-2.5 rounded-full"
            style={{ backgroundColor: business.brandColor }}
          />
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              {business.name}
            </h1>
            <p className="text-xs text-slate-500">
              Showing all scans and 1–5★ ratings (≤ {business.lowRatingThreshold}★ internal ·{" "}
              {business.lowRatingThreshold + 1}–5★ Google)
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {businesses.length > 1 ? (
            <select
              value={selectedBusinessId}
              aria-label="Select business"
              onChange={(e) => handleBusinessChange(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-800 shadow-xs focus:outline-none"
            >
              {businesses.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          ) : null}

          <div className="flex items-center rounded-xl border border-slate-200 bg-white p-1 text-xs shadow-xs">
            {(["7d", "30d", "90d"] as StatsRange[]).map((r) => (
              <button
                key={r}
                type="button"
                disabled={loading}
                onClick={() => handleRangeChange(r)}
                className={cn(
                  "rounded-lg px-3 py-1.5 font-semibold transition",
                  range === r
                    ? "bg-slate-900 text-white"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                )}
              >
                {r}
              </button>
            ))}
          </div>

          <a
            href={`/api/client/export.csv?businessId=${encodeURIComponent(
              selectedBusinessId
            )}&range=${range}`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 shadow-xs transition hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </a>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="text-xs font-medium text-slate-500">Total Scans</div>
          <div className="mt-2 text-2xl font-bold text-slate-900">{summary.totalScans}</div>
          <div className="mt-1 text-xs text-slate-500">
            {summary.totalRatings} ratings logged
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="text-xs font-medium text-slate-500">Routed to Google (3–5★)</div>
          <div className="mt-2 text-2xl font-bold text-emerald-700">{summary.googleRoutes}</div>
          <div className="mt-1 text-xs text-slate-500">Recorded in website</div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="text-xs font-medium text-slate-500">Internal Feedback (1–2★)</div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-amber-700">
              {summary.internalFeedbackCount}
            </span>
            {summary.unreadFeedbackCount > 0 ? (
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                {summary.unreadFeedbackCount} unread
              </span>
            ) : null}
          </div>
          <div className="mt-1 text-xs text-slate-500">Private inbox</div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="text-xs font-medium text-slate-500">Average Rating</div>
          <div className="mt-2 flex items-center gap-1.5 text-2xl font-bold text-slate-900">
            {summary.averageRating !== null ? summary.averageRating.toFixed(2) : "—"}
            <Star className="h-5 w-5 fill-amber-400 text-amber-500" />
          </div>
          <div className="mt-1 text-xs text-slate-500">Across all 1–5★ taps</div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="text-xs font-medium text-slate-500">Google Route Rate</div>
          <div className="mt-2 flex items-center gap-1.5 text-2xl font-bold text-slate-900">
            {summary.googleRouteRate}%
            <TrendingUp className="h-5 w-5 text-emerald-600" />
          </div>
          <div className="mt-1 text-xs text-slate-500">Google clicks ÷ scans</div>
        </div>
      </div>

      {/* Charts */}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Scans & Ratings Over Time
              </h2>
              <p className="text-xs text-slate-500">
                Daily scans alongside 3–5★ Google routes and 1–2★ internal routes
              </p>
            </div>
          </div>
          <div className="h-64 w-full">
            {chartsReady ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={stats.timeSeries}
                  margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis
                    dataKey="date"
                    tickFormatter={formatShortDate}
                    tick={{ fontSize: 11, fill: "#64748b" }}
                  />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#64748b" }} />
                  <Tooltip
                    labelFormatter={(label) => formatShortDate(String(label))}
                    contentStyle={{
                      borderRadius: 12,
                      borderColor: "#e2e8f0",
                      fontSize: 12,
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="scans"
                    name="Total Scans"
                    stroke="#0f172a"
                    fill="#e2e8f0"
                    strokeWidth={2}
                  />
                  <Area
                    type="monotone"
                    dataKey="googleRoutes"
                    name="Google (3–5★)"
                    stroke="#059669"
                    fill="#d1fae5"
                    strokeWidth={2}
                  />
                  <Area
                    type="monotone"
                    dataKey="internalRoutes"
                    name="Internal (1–2★)"
                    stroke="#d97706"
                    fill="#fef3c7"
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full w-full animate-pulse rounded-xl bg-slate-100" />
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="mb-4">
            <h2 className="text-base font-semibold text-slate-900">Rating Distribution</h2>
            <p className="text-xs text-slate-500">
              Amber = Internal (1–2★) · Emerald = Google (3–5★)
            </p>
          </div>
          <div className="h-64 w-full">
            {chartsReady ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={stats.ratingDistribution}
                  margin={{ top: 8, right: 8, left: -20, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis
                    dataKey="stars"
                    tickFormatter={(s) => `${s}★`}
                    tick={{ fontSize: 12, fill: "#475569" }}
                  />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#64748b" }} />
                  <Tooltip
                    formatter={(val) => [`${val} ratings`, "Count"]}
                    labelFormatter={(label) => `${label} Star${Number(label) > 1 ? "s" : ""}`}
                    contentStyle={{
                      borderRadius: 12,
                      borderColor: "#e2e8f0",
                      fontSize: 12,
                    }}
                  />
                  <Bar dataKey="count" radius={[8, 8, 0, 0]}>
                    {stats.ratingDistribution.map((entry) => (
                      <Cell
                        key={entry.stars}
                        fill={entry.routedTo === "internal" ? "#d97706" : "#059669"}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full w-full animate-pulse rounded-xl bg-slate-100" />
            )}
          </div>
        </div>
      </div>

      {/* Unified All Ratings (1-5★) & Private Feedback Inbox */}
      <section className="rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-6 py-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              All Ratings & Private Feedback ({stats.ratingsFeed.length})
            </h2>
            <p className="text-xs text-slate-500">
              Both 3–5★ Google-routed ratings and 1–2★ internal feedback appear here in real time.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1 text-xs">
            {(
              [
                ["all", "All Ratings (1–5★)"],
                ["google", "Google-Routed (3–5★)"],
                ["internal", "Internal (1–2★)"],
                ["unread", "Unread Feedback"],
              ] as Array<[FeedFilter, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFeedFilter(key)}
                className={cn(
                  "rounded-lg px-2.5 py-1.5 font-medium transition",
                  feedFilter === key
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                )}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="divide-y divide-slate-100">
          {filteredFeed.length === 0 ? (
            <div className="px-6 py-10 text-center text-sm text-slate-500">
              No ratings match this filter for the selected time range.
            </div>
          ) : (
            filteredFeed.map((item) => (
              <div
                key={item.id}
                className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-start sm:justify-between"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-0.5 rounded-lg bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-900">
                      {item.stars}
                      <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                    </span>

                    {item.routedTo === "google" ? (
                      <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
                        Routed to Google
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800 ring-1 ring-amber-200">
                        <MessageSquareWarning className="h-3 w-3" />
                        Internal Feedback
                      </span>
                    )}

                    <span className="text-xs text-slate-400">{formatDateTime(item.ts)}</span>
                  </div>

                  {item.feedbackMessage ? (
                    <div className="rounded-xl bg-amber-50/60 px-3.5 py-2.5 text-sm text-slate-800">
                      <p>&ldquo;{item.feedbackMessage}&rdquo;</p>
                      {(item.contactName || item.contactInfo) && (
                        <p className="mt-1 text-xs text-slate-500">
                          From: {[item.contactName, item.contactInfo].filter(Boolean).join(" · ")}
                        </p>
                      )}
                    </div>
                  ) : item.routedTo === "internal" ? (
                    <p className="text-xs italic text-slate-400">
                      Low rating recorded; customer did not submit a written message.
                    </p>
                  ) : null}
                </div>

                {item.feedbackId !== null && item.feedbackStatus ? (
                  <div className="shrink-0">
                    <select
                      value={item.feedbackStatus}
                      aria-label="Feedback status"
                      onChange={(e) =>
                        updateFeedbackStatus(item.feedbackId!, e.target.value as FeedbackStatus)
                      }
                      className={cn(
                        "rounded-lg border px-2.5 py-1.5 text-xs font-semibold focus:outline-none",
                        item.feedbackStatus === "new"
                          ? "border-amber-300 bg-amber-50 text-amber-800"
                          : item.feedbackStatus === "read"
                            ? "border-blue-200 bg-blue-50 text-blue-800"
                            : "border-emerald-200 bg-emerald-50 text-emerald-800"
                      )}
                    >
                      <option value="new">New</option>
                      <option value="read">Read</option>
                      <option value="resolved">Resolved</option>
                    </select>
                  </div>
                ) : null}
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
