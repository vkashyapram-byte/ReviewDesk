import crypto from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { sanitizeHexColor, sanitizeHttpsUrl, sanitizeText } from "@/lib/security";
import { createAnonClient } from "@/lib/supabase/server";
import type {
  AdminBusinessOverview,
  Business,
  BusinessMode,
  BusinessStatus,
  DashboardStats,
  FeedbackStatus,
  PrivateFeedback,
  Profile,
  PublicBusinessLink,
  RatingDistributionPoint,
  RatingFeedItem,
  RoutedTo,
  StatsRange,
  Tag,
  TagStatus,
  TagWithBusiness,
  TimeSeriesPoint,
  UserRole,
} from "./types";

interface DbBusinessRow {
  id: string;
  name: string;
  place_id: string | null;
  review_url: string | null;
  use_external_review_url: boolean;
  logo_url: string | null;
  brand_color: string;
  low_rating_threshold: number;
  mode: BusinessMode;
  feedback_email: string | null;
  status: BusinessStatus;
  created_at: string;
}

interface DbTagRow {
  id: string;
  business_id: string;
  code: string;
  label: string;
  status: TagStatus;
  destination_override: string | null;
  created_at: string;
}

interface DbProfileRow {
  id: string;
  role: UserRole;
  name: string;
  email: string;
  created_at: string;
}

interface DbFeedbackRow {
  id: number;
  business_id: string;
  tag_id: string | null;
  scan_id: number | null;
  rating: number;
  message: string;
  contact_name: string | null;
  contact_info: string | null;
  status: FeedbackStatus;
  ts: string;
}

function mapBusiness(row: DbBusinessRow): Business {
  return {
    id: row.id,
    name: row.name,
    placeId: row.place_id,
    reviewUrl: row.review_url,
    useExternalReviewUrl: Boolean(row.use_external_review_url),
    logoUrl: row.logo_url,
    brandColor: sanitizeHexColor(row.brand_color),
    lowRatingThreshold: row.low_rating_threshold,
    mode: row.mode,
    feedbackEmail: row.feedback_email,
    status: row.status,
    createdAt: row.created_at,
  };
}

function mapTag(row: DbTagRow): Tag {
  return {
    id: row.id,
    businessId: row.business_id,
    code: row.code,
    label: row.label,
    status: row.status,
    destinationOverride: row.destination_override,
    createdAt: row.created_at,
  };
}

function mapProfile(row: DbProfileRow): Profile {
  return {
    id: row.id,
    role: row.role,
    name: row.name,
    email: row.email,
    createdAt: row.created_at,
  };
}

function mapFeedback(row: DbFeedbackRow): PrivateFeedback {
  return {
    id: row.id,
    businessId: row.business_id,
    tagId: row.tag_id,
    scanId: row.scan_id,
    rating: row.rating,
    message: row.message,
    contactName: row.contact_name,
    contactInfo: row.contact_info,
    status: row.status,
    ts: row.ts,
  };
}

function generateShortCode(): string {
  const alphabet = "abcdefghjkmnpqrstuvwxyz23456789";
  let code = "";
  const bytes = crypto.randomBytes(6);
  for (let i = 0; i < 6; i += 1) {
    code += alphabet[bytes[i] % alphabet.length];
  }
  return code;
}

function parseUserAgent(ua: string | null): { device: string; os: string } {
  if (!ua) return { device: "Unknown", os: "Unknown" };
  const lower = ua.toLowerCase();
  const device = /mobile|iphone|android|ipad/.test(lower) ? "Mobile" : "Desktop";
  let os = "Other";
  if (lower.includes("iphone") || lower.includes("ipad") || lower.includes("ios")) {
    os = "iOS";
  } else if (lower.includes("android")) {
    os = "Android";
  } else if (lower.includes("mac os")) {
    os = "macOS";
  } else if (lower.includes("windows")) {
    os = "Windows";
  } else if (lower.includes("linux")) {
    os = "Linux";
  }
  return { device, os };
}

export async function getProfileById(
  supabase: SupabaseClient,
  id: string
): Promise<Profile | null> {
  const { data, error } = await supabase
    .from("profiles")
    .select("id, role, name, email, created_at")
    .eq("id", id)
    .maybeSingle();

  if (error || !data) return null;
  return mapProfile(data as DbProfileRow);
}

export async function listPublicBusinessLinks(): Promise<PublicBusinessLink[]> {
  const supabase = createAnonClient();
  const { data, error } = await supabase.rpc("list_public_business_links");
  if (error || !Array.isArray(data)) return [];
  return data as PublicBusinessLink[];
}

export async function getBusinessesForUser(supabase: SupabaseClient): Promise<Business[]> {
  const { data, error } = await supabase
    .from("businesses")
    .select("*")
    .order("created_at", { ascending: true });

  if (error || !data) return [];
  return (data as DbBusinessRow[]).map(mapBusiness);
}

export async function userCanAccessBusiness(
  supabase: SupabaseClient,
  businessId: string
): Promise<boolean> {
  const { data, error } = await supabase
    .from("businesses")
    .select("id")
    .eq("id", businessId)
    .maybeSingle();

  return !error && Boolean(data);
}

export async function getBusinessById(
  supabase: SupabaseClient,
  id: string
): Promise<Business | null> {
  const { data, error } = await supabase
    .from("businesses")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error || !data) return null;
  return mapBusiness(data as DbBusinessRow);
}

export async function listAdminBusinessOverviews(
  supabase: SupabaseClient
): Promise<AdminBusinessOverview[]> {
  const [bizRes, tagsRes, linksRes, scansRes, ratingsRes, fbRes] = await Promise.all([
    supabase.from("businesses").select("*").order("created_at", { ascending: false }),
    supabase.from("tags").select("*").order("created_at", { ascending: true }),
    supabase.from("client_business").select("business_id, profiles(email)"),
    supabase.from("scan_events").select("business_id"),
    supabase.from("ratings").select("business_id, stars, routed_to"),
    supabase.from("private_feedback").select("business_id, status"),
  ]);

  if (bizRes.error || !bizRes.data) return [];

  const businesses = (bizRes.data as DbBusinessRow[]).map(mapBusiness);
  const tags = ((tagsRes.data ?? []) as DbTagRow[]).map(mapTag);
  const links = (linksRes.data ?? []) as unknown as Array<{
    business_id: string;
    profiles: { email: string } | Array<{ email: string }> | null;
  }>;
  const scans = (scansRes.data ?? []) as Array<{ business_id: string }>;
  const ratings = (ratingsRes.data ?? []) as Array<{
    business_id: string;
    stars: number;
    routed_to: RoutedTo;
  }>;
  const feedbacks = (fbRes.data ?? []) as Array<{
    business_id: string;
    status: FeedbackStatus;
  }>;

  return businesses.map((business) => {
    const primaryTag = tags.find((t) => t.businessId === business.id) ?? null;
    const linkRow = links.find((l) => l.business_id === business.id);
    const linkedProfile = linkRow?.profiles;
    const ownerEmail = Array.isArray(linkedProfile)
      ? (linkedProfile[0]?.email ?? null)
      : (linkedProfile?.email ?? null);

    const bScans = scans.filter((s) => s.business_id === business.id).length;
    const bRatings = ratings.filter((r) => r.business_id === business.id);
    const googleRoutes = bRatings.filter((r) => r.routed_to === "google").length;
    const internalFeedbackCount = bRatings.filter((r) => r.routed_to === "internal").length;
    const unreadFeedbackCount = feedbacks.filter(
      (f) => f.business_id === business.id && f.status === "new"
    ).length;

    const avg =
      bRatings.length > 0
        ? Number((bRatings.reduce((acc, r) => acc + r.stars, 0) / bRatings.length).toFixed(2))
        : null;

    return {
      business,
      primaryTag,
      ownerEmail,
      totalScans: bScans,
      totalRatings: bRatings.length,
      googleRoutes,
      internalFeedbackCount,
      unreadFeedbackCount,
      averageRating: avg,
    };
  });
}

export async function createBusiness(
  supabase: SupabaseClient,
  input: {
    name: string;
    brandColor?: string;
    lowRatingThreshold?: number;
    mode?: BusinessMode;
    placeId?: string | null;
    reviewUrl?: string | null;
    useExternalReviewUrl?: boolean;
    feedbackEmail?: string | null;
  }
): Promise<Business> {
  const cleanedUrl = input.reviewUrl?.trim() || null;
  const cleanedPlaceId = input.placeId?.trim() || null;

  const { data, error } = await supabase
    .from("businesses")
    .insert({
      name: sanitizeText(input.name, 120),
      place_id: cleanedPlaceId,
      review_url: cleanedUrl,
      use_external_review_url:
        input.useExternalReviewUrl ?? Boolean(cleanedUrl || cleanedPlaceId),
      logo_url: null,
      brand_color: sanitizeHexColor(input.brandColor),
      low_rating_threshold: input.lowRatingThreshold ?? 2,
      mode: input.mode ?? "rate_first",
      feedback_email: sanitizeText(input.feedbackEmail, 254) || null,
      status: "active",
    })
    .select("*")
    .single();

  if (error || !data) {
    throw new Error(error?.message || "Failed to insert business.");
  }

  const business = mapBusiness(data as DbBusinessRow);

  const slugBase = input.name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 12);

  let code = slugBase || generateShortCode();
  const { data: existingTag } = await supabase
    .from("tags")
    .select("id")
    .eq("code", code)
    .maybeSingle();

  if (existingTag) {
    code = `${code}-${generateShortCode().slice(0, 3)}`;
  }

  await createTag(supabase, {
    businessId: business.id,
    label: "Main Link",
    code,
  });

  return business;
}

export async function updateBusiness(
  supabase: SupabaseClient,
  id: string,
  patch: Partial<{
    name: string;
    brandColor: string;
    lowRatingThreshold: number;
    mode: BusinessMode;
    placeId: string | null;
    reviewUrl: string | null;
    useExternalReviewUrl: boolean;
    feedbackEmail: string | null;
    status: BusinessStatus;
  }>
): Promise<Business | null> {
  const existing = await getBusinessById(supabase, id);
  if (!existing) return null;

  const { data, error } = await supabase
    .from("businesses")
    .update({
      name: patch.name !== undefined ? sanitizeText(patch.name, 120) : existing.name,
      brand_color:
        patch.brandColor !== undefined ? sanitizeHexColor(patch.brandColor) : existing.brandColor,
      low_rating_threshold:
        patch.lowRatingThreshold !== undefined
          ? patch.lowRatingThreshold
          : existing.lowRatingThreshold,
      mode: patch.mode !== undefined ? patch.mode : existing.mode,
      place_id:
        patch.placeId !== undefined ? patch.placeId?.trim() || null : existing.placeId,
      review_url:
        patch.reviewUrl !== undefined ? patch.reviewUrl?.trim() || null : existing.reviewUrl,
      use_external_review_url:
        patch.useExternalReviewUrl !== undefined
          ? patch.useExternalReviewUrl
          : existing.useExternalReviewUrl,
      feedback_email:
        patch.feedbackEmail !== undefined
          ? sanitizeText(patch.feedbackEmail, 254) || null
          : existing.feedbackEmail,
      status: patch.status !== undefined ? patch.status : existing.status,
    })
    .eq("id", id)
    .select("*")
    .maybeSingle();

  if (error || !data) return null;
  return mapBusiness(data as DbBusinessRow);
}

export async function deleteBusiness(supabase: SupabaseClient, id: string): Promise<boolean> {
  const { data, error } = await supabase
    .from("businesses")
    .delete()
    .eq("id", id)
    .select("id")
    .maybeSingle();

  return !error && Boolean(data);
}

export async function listTags(supabase: SupabaseClient, businessId?: string): Promise<Tag[]> {
  let query = supabase.from("tags").select("*").order("created_at", { ascending: false });
  if (businessId) {
    query = query.eq("business_id", businessId);
  }
  const { data, error } = await query;
  if (error || !data) return [];
  return (data as DbTagRow[]).map(mapTag);
}

export async function getTagById(supabase: SupabaseClient, id: string): Promise<Tag | null> {
  const { data, error } = await supabase.from("tags").select("*").eq("id", id).maybeSingle();
  if (error || !data) return null;
  return mapTag(data as DbTagRow);
}

export async function getTagWithBusinessByCode(code: string): Promise<TagWithBusiness | null> {
  const supabase = createAnonClient();
  const { data, error } = await supabase.rpc("get_public_tag", { p_code: code });
  if (error || !data) return null;
  const parsed = data as TagWithBusiness;
  return {
    tag: {
      ...parsed.tag,
      destinationOverride: sanitizeHttpsUrl(parsed.tag.destinationOverride),
    },
    business: {
      ...parsed.business,
      brandColor: sanitizeHexColor(parsed.business.brandColor),
      reviewUrl: sanitizeHttpsUrl(parsed.business.reviewUrl),
    },
  };
}

export async function createTag(
  supabase: SupabaseClient,
  input: {
    businessId: string;
    label: string;
    code?: string;
    destinationOverride?: string | null;
  }
): Promise<Tag> {
  let code = input.code?.trim().toLowerCase().replace(/[^a-z0-9-_]/g, "") || "";
  if (!code) {
    code = generateShortCode();
  }

  const { data, error } = await supabase
    .from("tags")
    .insert({
      business_id: input.businessId,
      code,
      label: sanitizeText(input.label, 80),
      status: "active",
      destination_override: sanitizeHttpsUrl(input.destinationOverride),
    })
    .select("*")
    .single();

  if (error || !data) {
    throw new Error(error?.message || "Failed to create tag.");
  }

  return mapTag(data as DbTagRow);
}

export async function updateTag(
  supabase: SupabaseClient,
  id: string,
  patch: Partial<{ label: string; status: TagStatus; destinationOverride: string | null }>,
  actorId?: string | null
): Promise<Tag | null> {
  const existing = await getTagById(supabase, id);
  if (!existing) return null;

  const nextLabel = patch.label !== undefined ? sanitizeText(patch.label, 80) : existing.label;
  const nextStatus = patch.status !== undefined ? patch.status : existing.status;
  const nextDestination =
    patch.destinationOverride !== undefined
      ? sanitizeHttpsUrl(patch.destinationOverride)
      : existing.destinationOverride;

  const { data, error } = await supabase
    .from("tags")
    .update({
      label: nextLabel,
      status: nextStatus,
      destination_override: nextDestination,
    })
    .eq("id", id)
    .select("*")
    .maybeSingle();

  if (error || !data) return null;

  if (patch.destinationOverride !== undefined && nextDestination !== existing.destinationOverride) {
    await supabase.from("tag_versions").insert({
      tag_id: id,
      destination: nextDestination ?? "__business_default__",
      changed_by: actorId ?? null,
    });
  }

  return mapTag(data as DbTagRow);
}

export async function logScanEvent(input: {
  code: string;
  userAgent: string | null;
  sessionId: string | null;
}): Promise<number> {
  const supabase = createAnonClient();
  const { device, os } = parseUserAgent(input.userAgent);
  const { data, error } = await supabase.rpc("log_public_scan", {
    p_code: input.code,
    p_device: device,
    p_os: os,
    p_session_id: input.sessionId ?? crypto.randomUUID(),
  });
  if (error || typeof data !== "number") return 0;
  return data;
}

export async function logGoogleClick(input: {
  code: string;
  scanId: number | null;
}): Promise<number> {
  const supabase = createAnonClient();
  const { data, error } = await supabase.rpc("log_public_direct_click", {
    p_code: input.code,
    p_scan_id: input.scanId,
  });
  if (error || typeof data !== "number") return 0;
  return data;
}

export function resolveGoogleDestination(
  business: Business,
  tag: Tag
): {
  url: string;
  isExternal: boolean;
} {
  const safeOverride = sanitizeHttpsUrl(tag.destinationOverride);
  if (safeOverride) {
    return { url: safeOverride, isExternal: true };
  }
  const safeReviewUrl = sanitizeHttpsUrl(business.reviewUrl);
  if (safeReviewUrl) {
    return { url: safeReviewUrl, isExternal: true };
  }
  if (business.placeId) {
    return {
      url: `https://search.google.com/local/writereview?placeid=${encodeURIComponent(business.placeId)}`,
      isExternal: true,
    };
  }
  return { url: `/r/${tag.code}/thanks`, isExternal: false };
}

export async function recordRating(input: {
  code: string;
  scanId: number | null;
  stars: number;
}): Promise<{
  rating: { id: number; stars: number; routedTo: RoutedTo };
  nextUrl: string;
  isExternal: boolean;
} | null> {
  const supabase = createAnonClient();
  const { data, error } = await supabase.rpc("record_public_rating", {
    p_code: input.code,
    p_scan_id: input.scanId,
    p_stars: input.stars,
  });

  if (error || !data) return null;
  return data as {
    rating: { id: number; stars: number; routedTo: RoutedTo };
    nextUrl: string;
    isExternal: boolean;
  };
}

export async function createPrivateFeedback(input: {
  code: string;
  scanId: number | null;
  rating: number;
  message: string;
  contactName?: string | null;
  contactInfo?: string | null;
}): Promise<PrivateFeedback | null> {
  const supabase = createAnonClient();
  const { data, error } = await supabase.rpc("submit_public_feedback", {
    p_code: input.code,
    p_scan_id: input.scanId,
    p_rating: input.rating,
    p_message: input.message,
    p_contact_name: input.contactName ?? null,
    p_contact_info: input.contactInfo ?? null,
  });

  if (error || !data) return null;
  return data as PrivateFeedback;
}

export async function updateFeedbackStatus(
  supabase: SupabaseClient,
  feedbackId: number,
  status: FeedbackStatus
): Promise<PrivateFeedback | null> {
  const { data, error } = await supabase
    .from("private_feedback")
    .update({ status })
    .eq("id", feedbackId)
    .select("*")
    .maybeSingle();

  if (error || !data) return null;
  return mapFeedback(data as DbFeedbackRow);
}

function getRangeCutoff(range: StatsRange): { days: number; cutoffIso: string } {
  const days = range === "7d" ? 7 : range === "90d" ? 90 : 30;
  const cutoff = new Date(Date.now() - days * 24 * 3600 * 1000).toISOString();
  return { days, cutoffIso: cutoff };
}

export async function getDashboardStats(
  supabase: SupabaseClient,
  businessId: string,
  range: StatsRange = "30d"
): Promise<DashboardStats | null> {
  const business = await getBusinessById(supabase, businessId);
  if (!business) return null;

  const { days, cutoffIso } = getRangeCutoff(range);

  const [scanRes, ratingRes, clickRes, fbRes] = await Promise.all([
    supabase
      .from("scan_events")
      .select("id, tag_id, ts")
      .eq("business_id", businessId)
      .gte("ts", cutoffIso)
      .order("ts", { ascending: true }),
    supabase
      .from("ratings")
      .select("id, scan_id, tag_id, stars, routed_to, ts")
      .eq("business_id", businessId)
      .gte("ts", cutoffIso)
      .order("ts", { ascending: false }),
    supabase
      .from("google_clicks")
      .select("id, scan_id, tag_id, ts")
      .eq("business_id", businessId)
      .gte("ts", cutoffIso),
    supabase
      .from("private_feedback")
      .select("id, tag_id, scan_id, rating, message, contact_name, contact_info, status, ts")
      .eq("business_id", businessId)
      .gte("ts", cutoffIso)
      .order("ts", { ascending: false }),
  ]);

  const scanRows = (scanRes.data ?? []) as Array<{ id: number; tag_id: string; ts: string }>;
  const ratingRows = (ratingRes.data ?? []) as Array<{
    id: number;
    scan_id: number | null;
    tag_id: string;
    stars: number;
    routed_to: RoutedTo;
    ts: string;
  }>;
  const clickRows = (clickRes.data ?? []) as Array<{
    id: number;
    scan_id: number | null;
    tag_id: string;
    ts: string;
  }>;
  const feedbackRows = (fbRes.data ?? []) as DbFeedbackRow[];

  const totalScans = scanRows.length;
  const totalRatings = ratingRows.length;
  const googleRoutes = ratingRows.filter((r) => r.routed_to === "google").length;
  const internalFeedbackCount = ratingRows.filter((r) => r.routed_to === "internal").length;
  const unreadFeedbackCount = feedbackRows.filter((f) => f.status === "new").length;
  const averageRating =
    totalRatings > 0
      ? Number((ratingRows.reduce((acc, r) => acc + r.stars, 0) / totalRatings).toFixed(2))
      : null;
  const googleRouteRate = totalScans > 0 ? Math.round((clickRows.length / totalScans) * 100) : 0;

  const seriesDays = Math.min(days, 30);
  const dayBuckets = new Map<string, TimeSeriesPoint>();
  for (let i = seriesDays - 1; i >= 0; i -= 1) {
    const d = new Date(Date.now() - i * 24 * 3600 * 1000).toISOString().slice(0, 10);
    dayBuckets.set(d, { date: d, scans: 0, ratings: 0, googleRoutes: 0, internalRoutes: 0 });
  }

  for (const s of scanRows) {
    const key = new Date(s.ts).toISOString().slice(0, 10);
    const bucket = dayBuckets.get(key);
    if (bucket) bucket.scans += 1;
  }
  for (const r of ratingRows) {
    const key = new Date(r.ts).toISOString().slice(0, 10);
    const bucket = dayBuckets.get(key);
    if (bucket) {
      bucket.ratings += 1;
      if (r.routed_to === "google") bucket.googleRoutes += 1;
      else bucket.internalRoutes += 1;
    }
  }

  const ratingDistribution: RatingDistributionPoint[] = [1, 2, 3, 4, 5].map((stars) => ({
    stars,
    count: ratingRows.filter((r) => r.stars === stars).length,
    routedTo: stars <= business.lowRatingThreshold ? "internal" : "google",
  }));

  const feedbackByScanId = new Map<number, DbFeedbackRow>();
  const orphanFeedback = new Set<number>();
  for (const fb of feedbackRows) {
    if (fb.scan_id !== null && !feedbackByScanId.has(fb.scan_id)) {
      feedbackByScanId.set(fb.scan_id, fb);
    } else {
      orphanFeedback.add(fb.id);
    }
  }

  const ratingsFeed: RatingFeedItem[] = ratingRows.map((r) => {
    const fb = r.scan_id !== null ? feedbackByScanId.get(r.scan_id) : undefined;
    return {
      id: r.id,
      ts: r.ts,
      stars: r.stars,
      routedTo: r.routed_to,
      feedbackId: fb?.id ?? null,
      feedbackMessage: fb?.message ?? null,
      contactName: fb?.contact_name ?? null,
      contactInfo: fb?.contact_info ?? null,
      feedbackStatus: fb?.status ?? null,
    };
  });

  for (const fb of feedbackRows) {
    if (orphanFeedback.has(fb.id)) {
      ratingsFeed.push({
        id: -fb.id,
        ts: fb.ts,
        stars: fb.rating,
        routedTo: "internal",
        feedbackId: fb.id,
        feedbackMessage: fb.message,
        contactName: fb.contact_name,
        contactInfo: fb.contact_info,
        feedbackStatus: fb.status,
      });
    }
  }

  ratingsFeed.sort((a, b) => (a.ts < b.ts ? 1 : -1));

  return {
    business,
    range,
    summary: {
      totalScans,
      totalRatings,
      googleRoutes,
      internalFeedbackCount,
      unreadFeedbackCount,
      averageRating,
      googleRouteRate,
    },
    timeSeries: Array.from(dayBuckets.values()),
    ratingDistribution,
    ratingsFeed,
  };
}
