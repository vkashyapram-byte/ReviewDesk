export interface GooglePlaceMatch {
  placeId: string;
  name: string;
  address: string;
  rating: number | null;
  userRatingCount: number | null;
  reviewUrl: string;
  mapsUri: string | null;
}

export interface NormalizedGoogleReviewTarget {
  placeId: string | null;
  reviewUrl: string | null;
  warning: string | null;
}

const PLACE_ID_REGEX = /^ChIJ[A-Za-z0-9_-]{10,}$/;

export function buildGoogleReviewUrlFromPlaceId(placeId: string): string {
  return `https://search.google.com/local/writereview?placeid=${encodeURIComponent(placeId.trim())}`;
}

/**
 * Normalizes a raw Google Place ID, Google write-review URL, g.page short link,
 * or Google Maps place URL into a canonical Place ID + review URL.
 */
export function parseAndNormalizeGoogleReviewInput(rawInput: string | null | undefined): {
  placeId: string | null;
  reviewUrl: string | null;
  error: string | null;
} {
  const value = rawInput?.trim() ?? "";
  if (!value) {
    return { placeId: null, reviewUrl: null, error: null };
  }

  // Direct Place ID pasted (e.g. ChIJ...)
  if (!value.includes("://") && !value.includes(".")) {
    if (!PLACE_ID_REGEX.test(value) && value.length < 10) {
      return {
        placeId: null,
        reviewUrl: null,
        error: "Enter a valid Google Place ID (e.g. ChIJ...) or a Google review URL.",
      };
    }
    return {
      placeId: value,
      reviewUrl: buildGoogleReviewUrlFromPlaceId(value),
      error: null,
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(value.startsWith("http") ? value : `https://${value}`);
  } catch {
    return {
      placeId: null,
      reviewUrl: null,
      error: "Invalid URL format for Google review link.",
    };
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return {
      placeId: null,
      reviewUrl: null,
      error: "Google review URL must use HTTPS.",
    };
  }
  parsed.protocol = "https:";

  const host = parsed.hostname.toLowerCase();
  const allowedHosts = [
    "search.google.com",
    "g.page",
    "maps.app.goo.gl",
    "goo.gl",
    "www.google.com",
    "google.com",
    "maps.google.com",
  ];
  const isGoogleHost =
    allowedHosts.includes(host) || host.startsWith("www.google.") || host.startsWith("google.");

  if (!isGoogleHost) {
    return {
      placeId: null,
      reviewUrl: null,
      error: "URL must be a Google review or Google Maps link (e.g. search.google.com or g.page).",
    };
  }

  const queryPlaceId =
    parsed.searchParams.get("placeid") ||
    parsed.searchParams.get("query_place_id") ||
    parsed.searchParams.get("place_id");

  if (queryPlaceId) {
    return {
      placeId: queryPlaceId,
      reviewUrl: buildGoogleReviewUrlFromPlaceId(queryPlaceId),
      error: null,
    };
  }

  // Normalize g.page/r/<id> to include /review when omitted
  if (host === "g.page" && parsed.pathname.startsWith("/r/") && !parsed.pathname.endsWith("/review")) {
    const cleanPath = parsed.pathname.replace(/\/+$/, "");
    return {
      placeId: null,
      reviewUrl: `https://g.page${cleanPath}/review`,
      error: null,
    };
  }

  return {
    placeId: null,
    reviewUrl: parsed.toString(),
    error: null,
  };
}

/**
 * Checks whether a normalized Google review URL resolves server-side without blocking save
 * when Google throttles cloud datacenter requests.
 */
export async function checkGoogleUrlReachable(url: string): Promise<string | null> {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(url, {
      method: "HEAD",
      redirect: "follow",
      signal: controller.signal,
    });
    clearTimeout(timer);

    if (res.status >= 400 && res.status !== 405 && res.status !== 403) {
      return `Warning: URL returned HTTP ${res.status} when checked from the server. Double-check the link.`;
    }
    return null;
  } catch {
    return "Could not verify URL reachability from server; saved anyway.";
  }
}

export async function searchGooglePlaces(query: string): Promise<{
  configured: boolean;
  results: GooglePlaceMatch[];
  error: string | null;
}> {
  const apiKey = process.env.GOOGLE_PLACES_API_KEY?.trim();
  if (!apiKey) {
    return {
      configured: false,
      results: [],
      error:
        "GOOGLE_PLACES_API_KEY is not configured yet. Add it in environment variables to enable live search, or paste a Place ID / Google review URL below.",
    };
  }

  const trimmed = query.trim();
  if (trimmed.length < 2) {
    return { configured: true, results: [], error: null };
  }

  try {
    const res = await fetch("https://places.googleapis.com/v1/places:searchText", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": apiKey,
        "X-Goog-FieldMask":
          "places.id,places.displayName,places.formattedAddress,places.rating,places.userRatingCount,places.googleMapsUri",
      },
      body: JSON.stringify({
        textQuery: trimmed,
        maxResultCount: 6,
      }),
    });

    if (!res.ok) {
      const text = await res.text();
      return {
        configured: true,
        results: [],
        error: `Google Places API error (${res.status}): ${text.slice(0, 180)}`,
      };
    }

    const json = (await res.json()) as {
      places?: Array<{
        id?: string;
        displayName?: { text?: string };
        formattedAddress?: string;
        rating?: number;
        userRatingCount?: number;
        googleMapsUri?: string;
      }>;
    };

    const results: GooglePlaceMatch[] = (json.places ?? [])
      .filter((p) => Boolean(p.id))
      .map((p) => ({
        placeId: p.id!,
        name: p.displayName?.text || "Unnamed Place",
        address: p.formattedAddress || "",
        rating: typeof p.rating === "number" ? p.rating : null,
        userRatingCount: typeof p.userRatingCount === "number" ? p.userRatingCount : null,
        reviewUrl: buildGoogleReviewUrlFromPlaceId(p.id!),
        mapsUri: p.googleMapsUri ?? null,
      }));

    return { configured: true, results, error: null };
  } catch {
    return {
      configured: true,
      results: [],
      error: "Failed to reach Google Places API.",
    };
  }
}
