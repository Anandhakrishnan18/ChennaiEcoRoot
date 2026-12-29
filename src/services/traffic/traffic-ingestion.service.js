import prisma from "../../lib/prisma.js";
import { getTrafficProviderConfig } from "./providers/traffic-provider.config.js";
import { createTrafficProvider } from "./providers/traffic-provider.factory.js";
import { classifyTrafficCondition } from "./traffic-classification.service.js";
import {
  haversineDistanceMeters,
  isValidCoordinatePair,
} from "../../utils/location.utils.js";

const MAX_MATCH_DISTANCE_METERS = 100;
let refreshInProgress = false;

/**
 * Normalizes provider-specific flow payloads into a uniform structure.
 * Rejects invalid/malformed records safely.
 */
export function normalizeTrafficResponse(providerName, rawObservations = []) {
  if (!Array.isArray(rawObservations)) {
    return [];
  }

  const normalized = [];
  for (const item of rawObservations) {
    if (!item || typeof item !== "object") continue;

    const lat = Number(item.latitude ?? item.lat);
    const lng = Number(item.longitude ?? item.lng ?? item.lon);
    if (!isValidCoordinatePair(lat, lng)) continue;

    const currentSpeedKmh =
      item.currentSpeedKmh !== undefined ? Number(item.currentSpeedKmh) : null;
    const freeFlowSpeedKmh =
      item.freeFlowSpeedKmh !== undefined
        ? Number(item.freeFlowSpeedKmh)
        : null;

    if (
      currentSpeedKmh !== null &&
      (!Number.isFinite(currentSpeedKmh) || currentSpeedKmh < 0 || currentSpeedKmh > 200)
    ) {
      continue;
    }

    if (
      freeFlowSpeedKmh !== null &&
      (!Number.isFinite(freeFlowSpeedKmh) || freeFlowSpeedKmh <= 0 || freeFlowSpeedKmh > 200)
    ) {
      continue;
    }

    const { classification, speedRatio } = classifyTrafficCondition({
      currentSpeedKmh,
      freeFlowSpeedKmh,
      classification: item.classification,
    });

    normalized.push({
      latitude: lat,
      longitude: lng,
      currentSpeedKmh,
      freeFlowSpeedKmh,
      speedRatio,
      classification,
      providerDurationSeconds:
        Number.isFinite(Number(item.providerDurationSeconds)) &&
        Number(item.providerDurationSeconds) > 0
          ? Math.round(Number(item.providerDurationSeconds))
          : null,
      confidence:
        Number.isFinite(Number(item.confidence))
          ? Math.min(1, Math.max(0, Number(item.confidence)))
          : 0.5,
      direction: ["BOTH", "FORWARD", "REVERSE"].includes(
        String(item.direction || "").toUpperCase()
      )
        ? String(item.direction).toUpperCase()
        : "BOTH",
      source: providerName || "unknown",
      observedAt: item.observedAt ? new Date(item.observedAt) : new Date(),
    });
  }

  return normalized;
}

/**
 * Matches normalized traffic observations to OSM road segments only when
 * the road midpoint/node is within MAX_MATCH_DISTANCE_METERS (100m).
 * Deduplicates by (roadId, direction) keeping the highest-confidence match.
 */
export function matchTrafficToRoadSegments(observations = [], roadsWithNodes = []) {
  const matchedByKey = new Map();

  for (const obs of observations) {
    let bestRoad = null;
    let minDist = Infinity;

    for (const road of roadsWithNodes) {
      const midLat = (road.fromLat + road.toLat) / 2;
      const midLng = (road.fromLng + road.toLng) / 2;
      const d = haversineDistanceMeters(obs.latitude, obs.longitude, midLat, midLng);
      if (d < minDist) {
        minDist = d;
        bestRoad = road;
      }
    }

    if (!bestRoad || minDist > MAX_MATCH_DISTANCE_METERS) {
      continue;
    }

    const matchConfidence = Number(
      Math.max(0.1, (obs.confidence ?? 0.5) * (1 - minDist / (MAX_MATCH_DISTANCE_METERS * 1.5))).toFixed(3)
    );
    const key = `${bestRoad.id}:${obs.direction}`;
    const existing = matchedByKey.get(key);

    if (!existing || matchConfidence > existing.confidence) {
      matchedByKey.set(key, {
        ...obs,
        roadId: bestRoad.id,
        confidence: matchConfidence,
      });
    }
  }

  return Array.from(matchedByKey.values());
}

export async function fetchTrafficConditions() {
  const cfg = getTrafficProviderConfig();
  const provider = createTrafficProvider(cfg);
  if (!provider.isAvailable()) {
    return {
      available: false,
      provider: provider.name,
      observations: [],
      reason: "Traffic provider is disabled or unconfigured.",
    };
  }

  const raw = await provider.fetchFlowObservations(cfg.chennaiBbox);
  const observations = normalizeTrafficResponse(
    provider.name,
    raw.observations || []
  );
  return {
    available: true,
    provider: provider.name,
    observations,
  };
}

export async function fetchTrafficIncidents() {
  const cfg = getTrafficProviderConfig();
  const provider = createTrafficProvider(cfg);
  if (!provider.isAvailable()) {
    return {
      available: false,
      provider: provider.name,
      incidents: [],
      reason: "Traffic provider is disabled or unconfigured.",
    };
  }
  return provider.fetchIncidents(cfg.chennaiBbox);
}

/**
 * Refreshes traffic data from the configured provider with overlap protection.
 * Preserves the last valid snapshot if the provider fails.
 */
export async function refreshTrafficData() {
  if (refreshInProgress) {
    return { refreshed: false, skipped: true, reason: "Refresh already in progress." };
  }

  refreshInProgress = true;
  const cfg = getTrafficProviderConfig();
  const providerName = cfg.provider || "disabled";

  try {
    const provider = createTrafficProvider(cfg);
    if (!provider.isAvailable()) {
      await prisma.trafficProviderStatus.upsert({
        where: { providerName },
        update: { isEnabled: false, lastAttemptAt: new Date() },
        create: { providerName, isEnabled: false, lastAttemptAt: new Date() },
      });
      return {
        refreshed: false,
        skipped: true,
        reason: "Traffic provider is disabled or API key is not configured.",
      };
    }

    const flowRes = await fetchTrafficConditions();
    const roads = await prisma.road.findMany({
      where: { isAccessible: true },
      take: 15000,
      select: {
        id: true,
        fromNode: { select: { latitude: true, longitude: true } },
        toNode: { select: { latitude: true, longitude: true } },
      },
    });

    const roadsWithNodes = roads.map((r) => ({
      id: r.id,
      fromLat: Number(r.fromNode.latitude),
      fromLng: Number(r.fromNode.longitude),
      toLat: Number(r.toNode.latitude),
      toLng: Number(r.toNode.longitude),
    }));

    const matched = matchTrafficToRoadSegments(
      flowRes.observations,
      roadsWithNodes
    );

    const now = new Date();
    const expiresAt = new Date(now.getTime() + cfg.refreshIntervalSeconds * 1000 * 2);

    const snapshot = await prisma.$transaction(async (tx) => {
      await tx.trafficSnapshot.updateMany({
        where: { isLatestValid: true },
        data: { isLatestValid: false },
      });

      const created = await tx.trafficSnapshot.create({
        data: {
          provider: provider.name,
          status: "ACTIVE",
          isLatestValid: true,
          observationCount: matched.length,
          observedAt: now,
          expiresAt,
        },
      });

      if (matched.length > 0) {
        await tx.roadTrafficCondition.createMany({
          data: matched.map((m) => ({
            snapshotId: created.id,
            roadId: m.roadId,
            classification: m.classification,
            currentSpeedKmh: m.currentSpeedKmh,
            freeFlowSpeedKmh: m.freeFlowSpeedKmh,
            speedRatio: m.speedRatio,
            providerDurationSeconds: m.providerDurationSeconds,
            confidence: m.confidence,
            direction: m.direction,
            source: m.source,
            observedAt: m.observedAt,
            expiresAt,
          })),
          skipDuplicates: true,
        });
      }

      await tx.trafficProviderStatus.upsert({
        where: { providerName: provider.name },
        update: {
          isEnabled: true,
          lastAttemptAt: now,
          lastSuccessAt: now,
          lastError: null,
          consecutiveFailures: 0,
        },
        create: {
          providerName: provider.name,
          isEnabled: true,
          lastAttemptAt: now,
          lastSuccessAt: now,
          consecutiveFailures: 0,
        },
      });

      return created;
    });

    return {
      refreshed: true,
      snapshotId: snapshot.id,
      matchedObservations: matched.length,
    };
  } catch (err) {
    // Preserve last valid snapshot on failure
    await prisma.trafficProviderStatus
      .upsert({
        where: { providerName },
        update: {
          lastAttemptAt: new Date(),
          lastError: String(err.message || "Refresh failed").slice(0, 500),
          consecutiveFailures: { increment: 1 },
        },
        create: {
          providerName,
          isEnabled: cfg.enabled,
          lastAttemptAt: new Date(),
          lastError: String(err.message || "Refresh failed").slice(0, 500),
          consecutiveFailures: 1,
        },
      })
      .catch(() => {});

    return {
      refreshed: false,
      error: err.message || "Traffic refresh failed; last valid snapshot preserved.",
    };
  } finally {
    refreshInProgress = false;
  }
}

export async function getTrafficDataStatus() {
  const cfg = getTrafficProviderConfig();
  const [latestSnapshot, providerStatus] = await Promise.all([
    prisma.trafficSnapshot.findFirst({
      where: { isLatestValid: true },
      orderBy: { observedAt: "desc" },
    }),
    cfg.provider
      ? prisma.trafficProviderStatus.findUnique({
          where: { providerName: cfg.provider },
        })
      : null,
  ]);

  const now = new Date();
  const isStale = latestSnapshot
    ? new Date(latestSnapshot.expiresAt) < now
    : true;

  return {
    enabled: cfg.enabled,
    provider: cfg.provider || "none",
    hasApiKey: cfg.hasApiKey,
    refreshIntervalSeconds: cfg.refreshIntervalSeconds,
    available: Boolean(latestSnapshot && !isStale),
    isStale,
    lastSuccessfulRefresh:
      latestSnapshot?.observedAt || providerStatus?.lastSuccessAt || null,
    observationCount: latestSnapshot?.observationCount || 0,
    lastError: providerStatus?.lastError || null,
  };
}
