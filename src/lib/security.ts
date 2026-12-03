import type { NextResponse } from "next/server";

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const CONTROL_CHARS_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g;

export function sanitizeText(value: unknown, maxLength = 500): string {
  if (typeof value !== "string") return "";
  return value.replace(CONTROL_CHARS_RE, "").trim().slice(0, maxLength);
}

export function sanitizeHexColor(value: unknown, fallback = "#0f172a"): string {
  if (typeof value !== "string") return fallback;
  const trimmed = value.trim();
  return HEX_COLOR_RE.test(trimmed) ? trimmed : fallback;
}

export function sanitizeHttpsUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:") return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function sanitizeNextPath(raw: unknown, fallback = "/dashboard"): string {
  if (typeof raw !== "string") return fallback;
  const trimmed = raw.trim();
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.startsWith("/\\") ||
    trimmed.includes("://") ||
    /[\r\n]/.test(trimmed)
  ) {
    return fallback;
  }
  return trimmed;
}

export function resolvePostAuthPath(role: "admin" | "client", requestedNext: unknown): string {
  const fallback = role === "admin" ? "/admin" : "/dashboard";
  const safeNext = sanitizeNextPath(requestedNext, "");
  if (
    !safeNext ||
    safeNext.startsWith("/login") ||
    safeNext.startsWith("/auth/") ||
    (role !== "admin" && safeNext.startsWith("/admin"))
  ) {
    return fallback;
  }
  return safeNext;
}

/**
 * Neutralizes spreadsheet formula injection (=, +, -, @, tab, CR) before RFC-4180 quoting.
 */
export function escapeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return "";
  let str = String(value).replace(/\u0000/g, "");
  if (/^[\s]*[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Verifies Origin / Referer on mutating requests matches the request Host for CSRF defense.
 */
export function verifySameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  const referer = request.headers.get("referer");
  const host = request.headers.get("x-forwarded-host") || request.headers.get("host");

  if (!host) return true;
  if (!origin && !referer) return true; // Non-browser API clients without Origin header

  const candidate = origin || referer!;
  try {
    const parsed = new URL(candidate);
    return parsed.host.toLowerCase() === host.toLowerCase();
  } catch {
    return false;
  }
}

export function getClientIp(request: Request): string {
  const fwd = request.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0]?.trim() || "unknown";
  return request.headers.get("x-real-ip") || "unknown";
}

interface RateBucket {
  count: number;
  resetAt: number;
}

const globalForRate = globalThis as typeof globalThis & {
  __reviewdeskRateMap?: Map<string, RateBucket>;
};

export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): { allowed: boolean; retryAfterSec: number } {
  const store = globalForRate.__reviewdeskRateMap ?? new Map<string, RateBucket>();
  globalForRate.__reviewdeskRateMap = store;

  const now = Date.now();
  // Prune expired buckets lazily when map grows
  if (store.size > 5000) {
    for (const [k, b] of store.entries()) {
      if (b.resetAt <= now) store.delete(k);
    }
  }

  const current = store.get(key);
  if (!current || current.resetAt <= now) {
    store.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSec: 0 };
  }

  if (current.count >= maxRequests) {
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((current.resetAt - now) / 1000)),
    };
  }

  current.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

const SAFE_HOST_RE = /^[a-zA-Z0-9.-]+(?::\d+)?$/;

export function getSafeRequestOrigin(request: Request): string {
  const { origin } = new URL(request.url);
  const forwardedHost = request.headers.get("x-forwarded-host")?.trim() ?? "";
  if (
    process.env.NODE_ENV !== "development" &&
    forwardedHost &&
    SAFE_HOST_RE.test(forwardedHost)
  ) {
    return `https://${forwardedHost}`;
  }
  return origin;
}

export function applyApiNoStoreHeaders(response: NextResponse): NextResponse {
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("X-Content-Type-Options", "nosniff");
  return response;
}
