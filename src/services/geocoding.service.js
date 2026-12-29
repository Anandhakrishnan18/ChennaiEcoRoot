import { normalizeSelectedLocation } from "@/utils/location.utils";

const NOMINATIM_BASE_URL = "https://nominatim.openstreetmap.org/search";

// Chennai bounding box: [minLon, minLat, maxLon, maxLat]
const CHENNAI_VIEWBOX = "79.95,12.80,80.38,13.30";

// In-memory cache (5-minute TTL) to minimize repeated Nominatim requests
const CACHE_TTL_MS = 5 * 60 * 1000;
const MIN_REQUEST_INTERVAL_MS = 1000;
const queryCache = new Map();
let lastRequestTimestamp = 0;

function extractArea(addressObj) {
  if (!addressObj) return "Chennai";
  return (
    addressObj.suburb ||
    addressObj.neighbourhood ||
    addressObj.city_district ||
    addressObj.town ||
    addressObj.city ||
    "Chennai"
  );
}

function createProviderError(message, statusCode) {
  const error = new Error(message);
  error.publicMessage = message;
  error.statusCode = statusCode;
  return error;
}

/**
 * Server-side geocoding service backed by OpenStreetMap Nominatim.
 * Prioritizes results within Chennai, Tamil Nadu and caches responses.
 */
export const geocodingService = {
  async searchChennaiLocations(query, limit = 5) {
    const trimmed = typeof query === "string" ? query.trim() : "";
    if (trimmed.length < 2) {
      return [];
    }

    const safeLimit = Math.min(Math.max(Number(limit) || 5, 1), 10);
    const cacheKey = `${trimmed.toLowerCase()}::${safeLimit}`;

    const cached = queryCache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
      return cached.results;
    }

    // Respect Nominatim's 1 request/second usage policy
    const now = Date.now();
    const elapsed = now - lastRequestTimestamp;
    if (elapsed < MIN_REQUEST_INTERVAL_MS) {
      await new Promise((resolve) =>
        setTimeout(resolve, MIN_REQUEST_INTERVAL_MS - elapsed)
      );
    }
    lastRequestTimestamp = Date.now();

    const searchQuery = trimmed.toLowerCase().includes("chennai")
      ? trimmed
      : `${trimmed}, Chennai, Tamil Nadu, India`;

    const params = new URLSearchParams({
      q: searchQuery,
      format: "jsonv2",
      addressdetails: "1",
      limit: String(safeLimit),
      countrycodes: "in",
      viewbox: CHENNAI_VIEWBOX,
      bounded: "0",
    });

    let response;
    try {
      response = await fetch(`${NOMINATIM_BASE_URL}?${params.toString()}`, {
        method: "GET",
        headers: {
          Accept: "application/json",
          "User-Agent": "ChennaiEcoRoots/0.1 (Next.js Route Planning App)",
        },
        signal: AbortSignal.timeout(8000),
      });
    } catch (err) {
      if (err?.name === "TimeoutError" || err?.name === "AbortError") {
        throw createProviderError("Geocoding service timed out. Please try again.", 504);
      }
      throw createProviderError("Unable to reach geocoding provider.", 503);
    }

    if (response.status === 429) {
      throw createProviderError(
        "Geocoding rate limit reached. Please wait a moment and try again.",
        429
      );
    }

    if (!response.ok) {
      throw createProviderError("Geocoding provider returned an error.", 502);
    }

    const rawResults = await response.json();
    if (!Array.isArray(rawResults)) {
      return [];
    }

    const normalized = rawResults
      .map((item) => {
        const area = extractArea(item.address);
        const shortName =
          item.name ||
          (typeof item.display_name === "string"
            ? item.display_name.split(",")[0]
            : "");

        return normalizeSelectedLocation({
          id: `osm-${item.place_id}`,
          name: shortName,
          displayName: item.display_name,
          latitude: Number(item.lat),
          longitude: Number(item.lon),
          address: item.display_name || "",
          area,
          city: item.address?.city || item.address?.state_district || "Chennai",
          postalCode: item.address?.postcode || null,
          source: "nominatim",
        });
      })
      .filter(Boolean);

    queryCache.set(cacheKey, {
      timestamp: Date.now(),
      results: normalized,
    });

    return normalized;
  },
};
