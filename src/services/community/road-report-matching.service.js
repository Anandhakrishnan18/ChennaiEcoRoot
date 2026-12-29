import prisma from "../../lib/prisma.js";
import {
  haversineDistanceMeters,
  isValidCoordinatePair,
} from "../../utils/location.utils.js";

export const DEFAULT_MAX_REPORT_MATCH_METERS = 100;

export function validateReportLocation(latitude, longitude) {
  if (
    latitude === null ||
    latitude === undefined ||
    latitude === "" ||
    typeof latitude === "boolean" ||
    longitude === null ||
    longitude === undefined ||
    longitude === "" ||
    typeof longitude === "boolean"
  ) {
    return { valid: false, latitude: null, longitude: null };
  }
  const lat = Number(latitude);
  const lng = Number(longitude);
  if (!isValidCoordinatePair(lat, lng)) {
    return { valid: false, latitude: null, longitude: null };
  }
  return {
    valid: true,
    latitude: Number(lat.toFixed(7)),
    longitude: Number(lng.toFixed(7)),
  };
}

export function calculateRoadMatchConfidence(
  distanceMeters,
  maxDistanceMeters = DEFAULT_MAX_REPORT_MATCH_METERS
) {
  if (
    typeof distanceMeters !== "number" ||
    !Number.isFinite(distanceMeters) ||
    distanceMeters < 0 ||
    distanceMeters > maxDistanceMeters
  ) {
    return 0;
  }
  const ratio = 1 - distanceMeters / (maxDistanceMeters * 1.25);
  return Number(Math.max(0.1, Math.min(1, ratio)).toFixed(3));
}

/**
 * Computes perpendicular/segment distance (meters) from point P to segment AB
 * using equirectangular projection around Chennai latitudes.
 */
function pointToSegmentDistanceMeters(pLat, pLng, aLat, aLng, bLat, bLng) {
  const midLat = (aLat + bLat) / 2;
  const midLng = (aLng + bLng) / 2;
  const dMid = haversineDistanceMeters(pLat, pLng, midLat, midLng);
  const dA = haversineDistanceMeters(pLat, pLng, aLat, aLng);
  const dB = haversineDistanceMeters(pLat, pLng, bLat, bLng);
  return Math.min(dMid, dA, dB);
}

/**
 * Finds the nearest accessible Chennai road segment within maxDistanceMeters
 * using a bounded MySQL RoadNode query (avoids loading all 139,885 roads).
 */
export async function findNearestRoadSegment(
  latitude,
  longitude,
  maxDistanceMeters = DEFAULT_MAX_REPORT_MATCH_METERS
) {
  const locCheck = validateReportLocation(latitude, longitude);
  if (!locCheck.valid) {
    return null;
  }

  const searchRadiusDeg = Math.max(0.003, maxDistanceMeters / 111000 + 0.002);

  const nearbyNodes = await prisma.roadNode.findMany({
    where: {
      isActive: true,
      latitude: {
        gte: locCheck.latitude - searchRadiusDeg,
        lte: locCheck.latitude + searchRadiusDeg,
      },
      longitude: {
        gte: locCheck.longitude - searchRadiusDeg,
        lte: locCheck.longitude + searchRadiusDeg,
      },
    },
    take: 250,
    select: { id: true },
  });

  if (nearbyNodes.length === 0) {
    return null;
  }

  const nodeIds = nearbyNodes.map((n) => n.id);
  const candidateRoads = await prisma.road.findMany({
    where: {
      isAccessible: true,
      OR: [{ fromNodeId: { in: nodeIds } }, { toNodeId: { in: nodeIds } }],
    },
    select: {
      id: true,
      name: true,
      roadType: true,
      fromNode: { select: { latitude: true, longitude: true } },
      toNode: { select: { latitude: true, longitude: true } },
    },
  });

  let bestRoad = null;
  let minDistance = Infinity;

  for (const road of candidateRoads) {
    const d = pointToSegmentDistanceMeters(
      locCheck.latitude,
      locCheck.longitude,
      Number(road.fromNode.latitude),
      Number(road.fromNode.longitude),
      Number(road.toNode.latitude),
      Number(road.toNode.longitude)
    );
    if (d < minDistance) {
      minDistance = d;
      bestRoad = road;
    }
  }

  if (!bestRoad || minDistance > maxDistanceMeters) {
    return null;
  }

  const confidence = calculateRoadMatchConfidence(minDistance, maxDistanceMeters);
  return {
    roadId: bestRoad.id,
    roadName: bestRoad.name,
    roadType: bestRoad.roadType,
    distanceMeters: Math.round(minDistance),
    matchConfidence: confidence,
  };
}

export async function matchReportToRoad(
  latitude,
  longitude,
  maxDistanceMeters = DEFAULT_MAX_REPORT_MATCH_METERS
) {
  const match = await findNearestRoadSegment(
    latitude,
    longitude,
    maxDistanceMeters
  );

  if (!match) {
    return {
      matched: false,
      roadId: null,
      roadName: null,
      matchConfidence: 0,
      distanceMeters: null,
    };
  }

  return {
    matched: true,
    ...match,
  };
}

export async function getReportsNearRoad(roadId, { limit = 20 } = {}) {
  return prisma.communityRoadReport.findMany({
    where: { roadId },
    orderBy: { createdAt: "desc" },
    take: limit,
    select: {
      id: true,
      reportNumber: true,
      category: true,
      title: true,
      description: true,
      severity: true,
      verificationStatus: true,
      reportStatus: true,
      confirmationCount: true,
      createdAt: true,
    },
  });
}
