import { isPedestrianAccessible } from "./pedestrian-profile.service.js";

const DEFAULT_MIN_SAVINGS_METERS = 50;
const DEFAULT_MIN_SAVINGS_PERCENT = 2;

const SHORTCUT_CATEGORIES = new Set([
  "PREFERRED_PEDESTRIAN",
  "SHARED_LOCAL",
]);

/**
 * Verifies that a candidate shortcut edge sequence is continuously connected
 * in the pedestrian graph and every segment is pedestrian-accessible.
 */
export function validateShortcutConnectivity(graph, shortcutEdges = []) {
  if (!graph?.nodes || !graph?.adjacency || !Array.isArray(shortcutEdges) || shortcutEdges.length === 0) {
    return false;
  }

  for (let i = 0; i < shortcutEdges.length; i += 1) {
    const edge = shortcutEdges[i];
    if (!graph.nodes.has(edge.fromNodeId) || !graph.nodes.has(edge.toNodeId)) {
      return false;
    }

    const neighbors = graph.adjacency.get(edge.fromNodeId) || [];
    const matchingEdge = neighbors.find(
      (n) => n.toNodeId === edge.toNodeId && n.roadId === edge.roadId
    );
    if (!matchingEdge) {
      return false;
    }

    if (
      !isPedestrianAccessible({
        ...matchingEdge,
        distanceMeters: matchingEdge.weight,
        isAccessible: true,
      })
    ) {
      return false;
    }

    if (i > 0 && shortcutEdges[i - 1].toNodeId !== edge.fromNodeId) {
      return false;
    }
  }

  return true;
}

/**
 * Computes actual distance saved in meters and percentage against a baseline route.
 */
export function calculateShortcutSavings(
  shortcutDistanceMeters,
  baselineDistanceMeters,
  {
    minSavingsMeters = DEFAULT_MIN_SAVINGS_METERS,
    minSavingsPercent = DEFAULT_MIN_SAVINGS_PERCENT,
  } = {}
) {
  const sDist = Number(shortcutDistanceMeters);
  const bDist = Number(baselineDistanceMeters);

  if (
    !Number.isFinite(sDist) ||
    !Number.isFinite(bDist) ||
    sDist <= 0 ||
    bDist <= 0 ||
    sDist >= bDist
  ) {
    return { savedMeters: 0, savedPercent: 0, isMeaningful: false };
  }

  const savedMeters = Math.round(bDist - sDist);
  const savedPercent = Number(((savedMeters / bDist) * 100).toFixed(2));
  const isMeaningful =
    savedMeters >= minSavingsMeters && savedPercent >= minSavingsPercent;

  return { savedMeters, savedPercent, isMeaningful };
}

/**
 * Detects genuine pedestrian shortcuts in a walking route by:
 * 1. Comparing overall walking distance against an ordinary vehicle-road baseline.
 * 2. Identifying connected pedestrian-preferred or contra-flow one-way segments
 *    that diverge from the vehicle baseline.
 */
export function detectPedestrianShortcuts(
  graph,
  walkingEdges = [],
  {
    baselineDistanceMeters = null,
    baselineRoadIds = new Set(),
    minSavingsMeters = DEFAULT_MIN_SAVINGS_METERS,
    minSavingsPercent = DEFAULT_MIN_SAVINGS_PERCENT,
  } = {}
) {
  if (!Array.isArray(walkingEdges) || walkingEdges.length === 0) {
    return {
      shortcuts: [],
      totalSavedMeters: 0,
      totalSavedPercent: 0,
    };
  }

  const walkingTotal = walkingEdges.reduce((sum, e) => sum + (e.weight || 0), 0);
  const overallSavings =
    baselineDistanceMeters !== null
      ? calculateShortcutSavings(walkingTotal, baselineDistanceMeters, {
          minSavingsMeters,
          minSavingsPercent,
        })
      : { savedMeters: 0, savedPercent: 0, isMeaningful: false };

  // Group contiguous walking segments that are pedestrian-preferred/local OR contra-flow
  // and not part of the ordinary vehicle baseline route
  const candidates = [];
  let currentGroup = [];

  for (const edge of walkingEdges) {
    const isContraFlow = Boolean(edge.vehicleOneWay && edge.reversed);
    const isPedShortcutType =
      SHORTCUT_CATEGORIES.has(edge.pedestrianCategory) ||
      edge.roadType === "SHORTCUT" ||
      edge.roadType === "PEDESTRIAN_PATH" ||
      isContraFlow;

    const divergesFromBaseline =
      baselineRoadIds.size === 0 || !baselineRoadIds.has(edge.roadId);

    if (isPedShortcutType && divergesFromBaseline) {
      currentGroup.push(edge);
    } else if (currentGroup.length > 0) {
      candidates.push(currentGroup);
      currentGroup = [];
    }
  }
  if (currentGroup.length > 0) {
    candidates.push(currentGroup);
  }

  const validShortcuts = [];

  for (let i = 0; i < candidates.length; i += 1) {
    const group = candidates[i];
    if (!validateShortcutConnectivity(graph, group)) continue;

    const segDist = group.reduce((s, e) => s + e.weight, 0);
    const hasDedicatedOrContra = group.some(
      (e) =>
        e.pedestrianCategory === "PREFERRED_PEDESTRIAN" ||
        (e.vehicleOneWay && e.reversed) ||
        e.roadType === "SHORTCUT"
    );

    if (!hasDedicatedOrContra && !overallSavings.isMeaningful) {
      continue;
    }

    validShortcuts.push({
      shortcutId: `shortcut-${i + 1}`,
      fromNodeId: group[0].fromNodeId,
      toNodeId: group[group.length - 1].toNodeId,
      roadIds: group.map((e) => e.roadId),
      names: Array.from(new Set(group.map((e) => e.name))).slice(0, 3),
      segmentCount: group.length,
      distanceMeters: Math.round(segDist),
      savedMeters: overallSavings.isMeaningful ? overallSavings.savedMeters : 0,
      savedPercent: overallSavings.isMeaningful ? overallSavings.savedPercent : 0,
      reason: group.some((e) => e.vehicleOneWay && e.reversed)
        ? "Bidirectional pedestrian access on one-way street"
        : "Pedestrian-accessible local/dedicated path",
    });
  }

  const ranked = rankShortcutCandidates(validShortcuts);

  return {
    shortcuts: ranked,
    totalSavedMeters: overallSavings.isMeaningful ? overallSavings.savedMeters : 0,
    totalSavedPercent: overallSavings.isMeaningful ? overallSavings.savedPercent : 0,
  };
}

export function rankShortcutCandidates(candidates = []) {
  return [...candidates].sort((a, b) => {
    if (b.savedMeters !== a.savedMeters) return b.savedMeters - a.savedMeters;
    if (b.savedPercent !== a.savedPercent) return b.savedPercent - a.savedPercent;
    return a.distanceMeters - b.distanceMeters;
  });
}
