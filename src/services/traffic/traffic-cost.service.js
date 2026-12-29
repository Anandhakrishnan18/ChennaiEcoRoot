import { DEFAULT_ROAD_SPEED_KMH } from "../route-comparison.service.js";
import { TRAFFIC_CLASSIFICATIONS } from "./traffic-classification.service.js";

const FALLBACK_SPEED_KMH = 20;

export function isTrafficConditionFresh(condition, now = new Date()) {
  if (!condition) return false;
  if (condition.expiresAt && new Date(condition.expiresAt) < now) {
    return false;
  }
  return true;
}

/**
 * Determines effective speed (km/h) for a road segment, falling back to
 * static road-type speed when live traffic is unavailable or stale.
 */
export function calculateTrafficAdjustedSpeed(
  road,
  trafficCondition = null,
  now = new Date()
) {
  const staticSpeedKmh =
    DEFAULT_ROAD_SPEED_KMH[road?.roadType] || FALLBACK_SPEED_KMH;

  if (
    trafficCondition &&
    isTrafficConditionFresh(trafficCondition, now) &&
    typeof trafficCondition.currentSpeedKmh === "number" &&
    Number.isFinite(trafficCondition.currentSpeedKmh) &&
    trafficCondition.currentSpeedKmh > 0
  ) {
    return {
      speedKmh: trafficCondition.currentSpeedKmh,
      staticSpeedKmh,
      isLive: true,
      classification:
        trafficCondition.classification || TRAFFIC_CLASSIFICATIONS.UNKNOWN,
    };
  }

  return {
    speedKmh: staticSpeedKmh,
    staticSpeedKmh,
    isLive: false,
    classification: TRAFFIC_CLASSIFICATIONS.UNKNOWN,
  };
}

/**
 * Speed-based travel time formula: (distanceMeters / 1000) / speedKmh * 3600.
 * Uses providerDurationSeconds directly when provided to avoid double-counting.
 */
export function calculateTrafficAdjustedTravelTime(
  distanceMeters,
  speedKmh,
  providerDurationSeconds = null
) {
  if (
    typeof providerDurationSeconds === "number" &&
    Number.isFinite(providerDurationSeconds) &&
    providerDurationSeconds > 0
  ) {
    return Math.round(providerDurationSeconds);
  }

  const dist = Number(distanceMeters);
  const spd = Number(speedKmh);
  if (!Number.isFinite(dist) || dist <= 0 || !Number.isFinite(spd) || spd <= 0) {
    return 0;
  }

  return Math.round(((dist / 1000) / spd) * 3600);
}

/**
 * Computes dynamic routing edge cost without mutating the cached base OSM graph.
 */
export function calculateDynamicEdgeCost(
  edge,
  {
    trafficByRoadId = new Map(),
    closuresByRoadId = new Map(),
    avoidClosures = true,
    trafficAware = true,
    now = new Date(),
  } = {}
) {
  const closure = closuresByRoadId.get(edge.roadId);
  if (avoidClosures && closure) {
    const dir = String(closure.direction || "BOTH").toUpperCase();
    const edgeDir = edge.reversed ? "REVERSE" : "FORWARD";
    if (dir === "BOTH" || dir === edgeDir) {
      return {
        blocked: true,
        reason: closure.closureReason || "Confirmed road closure",
      };
    }
  }

  const trafficCondition = trafficAware
    ? trafficByRoadId.get(edge.roadId) || null
    : null;

  const speedInfo = calculateTrafficAdjustedSpeed(edge, trafficCondition, now);
  const providerDur =
    speedInfo.isLive && trafficCondition?.providerDurationSeconds
      ? trafficCondition.providerDurationSeconds
      : null;

  const travelTimeSeconds = calculateTrafficAdjustedTravelTime(
    edge.weight,
    speedInfo.speedKmh,
    providerDur
  );

  const staticTimeSeconds = calculateTrafficAdjustedTravelTime(
    edge.weight,
    speedInfo.staticSpeedKmh,
    null
  );

  return {
    blocked: false,
    distanceMeters: edge.weight,
    travelTimeSeconds,
    staticTimeSeconds,
    dynamicCost: trafficAware ? travelTimeSeconds : edge.weight,
    isLive: speedInfo.isLive,
    classification: speedInfo.classification,
  };
}

export function getTrafficAdjustedRouteCost(pathEdges = [], options = {}) {
  let totalDistanceMeters = 0;
  let staticTimeSeconds = 0;
  let trafficAdjustedTimeSeconds = 0;
  let liveSegmentCount = 0;
  let heavilyCongestedCount = 0;

  for (const edge of pathEdges) {
    const cost = calculateDynamicEdgeCost(edge, options);
    totalDistanceMeters += edge.weight || 0;
    staticTimeSeconds += cost.staticTimeSeconds || 0;
    trafficAdjustedTimeSeconds += cost.travelTimeSeconds || 0;
    if (cost.isLive) liveSegmentCount += 1;
    if (
      cost.classification === TRAFFIC_CLASSIFICATIONS.HEAVY ||
      cost.classification === TRAFFIC_CLASSIFICATIONS.SEVERE
    ) {
      heavilyCongestedCount += 1;
    }
  }

  return {
    totalDistanceMeters: Math.round(totalDistanceMeters),
    staticTimeSeconds: Math.round(staticTimeSeconds),
    trafficAdjustedTimeSeconds: Math.round(trafficAdjustedTimeSeconds),
    liveSegmentCount,
    heavilyCongestedCount,
    hasLiveTraffic: liveSegmentCount > 0,
  };
}
