/**
 * Reusable validation and normalization utilities for selected locations
 * and geographic coordinates.
 */

export function isValidLatitude(lat) {
  return typeof lat === "number" && Number.isFinite(lat) && lat >= -90 && lat <= 90;
}

export function isValidLongitude(lng) {
  return typeof lng === "number" && Number.isFinite(lng) && lng >= -180 && lng <= 180;
}

export function isValidCoordinatePair(lat, lng) {
  return isValidLatitude(lat) && isValidLongitude(lng);
}

/**
 * Validates a selected location object before rendering on the map or persisting.
 */
export function isValidSelectedLocation(location) {
  if (!location || typeof location !== "object") {
    return false;
  }

  const name = typeof location.name === "string" ? location.name.trim() : "";
  if (name.length === 0) {
    return false;
  }

  const lat = Number(location.latitude);
  const lng = Number(location.longitude);

  return isValidCoordinatePair(lat, lng);
}

/**
 * Normalizes a location object to consistent numeric coordinates and trimmed strings.
 */
export function normalizeSelectedLocation(location) {
  if (!isValidSelectedLocation(location)) {
    return null;
  }

  return {
    id: location.id ?? null,
    name: location.name.trim(),
    displayName: (location.displayName || location.name).trim(),
    latitude: Number(Number(location.latitude).toFixed(7)),
    longitude: Number(Number(location.longitude).toFixed(7)),
    address: typeof location.address === "string" ? location.address.trim() : "",
    area: typeof location.area === "string" ? location.area.trim() : "Chennai",
    city: typeof location.city === "string" && location.city.trim() ? location.city.trim() : "Chennai",
    postalCode: typeof location.postalCode === "string" ? location.postalCode.trim() : null,
    source: location.source || "nominatim",
  };
}

const EARTH_RADIUS_METERS = 6371000;

/**
 * Calculates great-circle distance in meters between two WGS84 coordinates
 * using the Haversine formula.
 */
export function haversineDistanceMeters(lat1, lng1, lat2, lng2) {
  if (
    !isValidCoordinatePair(lat1, lng1) ||
    !isValidCoordinatePair(lat2, lng2)
  ) {
    throw new TypeError("Invalid coordinates provided to haversineDistanceMeters.");
  }

  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_METERS * c;
}
