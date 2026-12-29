import { MinPriorityQueue } from "../../utils/priority-queue.js";
import {
  haversineDistanceMeters,
  isValidCoordinatePair,
} from "../../utils/location.utils.js";

const DEFAULT_K = 3;
const MAX_K = 5;
const DEFAULT_SIMILARITY_THRESHOLD = 0.75;
const MAX_SPUR_POINTS = 20;

function computeHeuristicMeters(node, targetNode) {
  if (!node || !targetNode) return 0;
  const lat1 = Number(node.latitude);
  const lng1 = Number(node.longitude);
  const lat2 = Number(targetNode.latitude);
  const lng2 = Number(targetNode.longitude);
  if (!isValidCoordinatePair(lat1, lng1) || !isValidCoordinatePair(lat2, lng2)) {
    return 0;
  }
  return haversineDistanceMeters(lat1, lng1, lat2, lng2);
}

function getEdgeKey(edge) {
  return `${edge.fromNodeId}:${edge.toNodeId}:${edge.roadId}`;
}

function getPathSignature(pathEdges) {
  return pathEdges.map((e) => e.roadId).join(",");
}

/**
 * Computes distance-weighted Jaccard similarity (0.0 to 1.0) between two routes
 * based on shared road-segment IDs.
 */
export function computeRouteSimilarity(edgesA, edgesB) {
  if (!edgesA?.length || !edgesB?.length) return 0;

  const mapA = new Map();
  let totalA = 0;
  for (const e of edgesA) {
    mapA.set(e.roadId, (mapA.get(e.roadId) || 0) + e.weight);
    totalA += e.weight;
  }

  let shared = 0;
  let totalB = 0;
  const seenB = new Set();
  for (const e of edgesB) {
    totalB += e.weight;
    if (!seenB.has(e.roadId) && mapA.has(e.roadId)) {
      shared += Math.min(mapA.get(e.roadId), e.weight);
      seenB.add(e.roadId);
    }
  }

  const union = totalA + totalB - shared;
  if (union <= 0) return 0;
  return Number((shared / union).toFixed(4));
}

/**
 * Constrained A* shortest-path search supporting blocked nodes/edges (for Yen's)
 * and optional edge-weight penalties (for diverse corridor discovery).
 */
function runConstrainedAStar(
  graph,
  startNodeId,
  endNodeId,
  {
    blockedNodes = new Set(),
    blockedEdgeKeys = new Set(),
    penalizedRoadIds = null,
    penaltyFactor = 1,
    algorithm = "astar",
  } = {}
) {
  if (
    !graph.nodes.has(startNodeId) ||
    !graph.nodes.has(endNodeId) ||
    blockedNodes.has(startNodeId) ||
    blockedNodes.has(endNodeId)
  ) {
    return null;
  }

  if (startNodeId === endNodeId) {
    return {
      pathNodeIds: [startNodeId],
      pathEdges: [],
      totalDistanceMeters: 0,
      visitedCount: 1,
    };
  }

  const useHeuristic = algorithm === "astar";
  const targetNode = graph.nodes.get(endNodeId);
  const gScore = new Map();
  const realDistance = new Map();
  const previousNode = new Map();
  const previousEdge = new Map();
  const closedSet = new Set();
  const openQueue = new MinPriorityQueue();

  gScore.set(startNodeId, 0);
  realDistance.set(startNodeId, 0);
  const startH = useHeuristic
    ? computeHeuristicMeters(graph.nodes.get(startNodeId), targetNode)
    : 0;
  openQueue.insert(startNodeId, startH);

  while (!openQueue.isEmpty()) {
    const current = openQueue.extractMin();
    if (!current) break;

    const currentNodeId = current.value;
    if (closedSet.has(currentNodeId)) continue;
    closedSet.add(currentNodeId);

    if (currentNodeId === endNodeId) {
      const pathNodeIds = [];
      const pathEdges = [];
      let cursor = endNodeId;

      while (cursor !== undefined) {
        pathNodeIds.push(cursor);
        if (cursor === startNodeId) break;
        const edge = previousEdge.get(cursor);
        if (edge) pathEdges.push(edge);
        cursor = previousNode.get(cursor);
      }

      pathNodeIds.reverse();
      pathEdges.reverse();

      return {
        pathNodeIds,
        pathEdges,
        totalDistanceMeters: realDistance.get(endNodeId),
        visitedCount: closedSet.size,
      };
    }

    const currentG = gScore.get(currentNodeId) ?? Infinity;
    const currentReal = realDistance.get(currentNodeId) ?? Infinity;
    const neighbors = graph.adjacency.get(currentNodeId) || [];

    for (const edge of neighbors) {
      if (closedSet.has(edge.toNodeId)) continue;
      if (blockedNodes.has(edge.toNodeId)) continue;
      if (blockedEdgeKeys.has(getEdgeKey(edge))) continue;
      if (typeof edge.weight !== "number" || !Number.isFinite(edge.weight) || edge.weight < 0) {
        continue;
      }

      const effectiveWeight =
        penalizedRoadIds && penalizedRoadIds.has(edge.roadId)
          ? edge.weight * penaltyFactor
          : edge.weight;

      const tentativeG = currentG + effectiveWeight;
      const knownG = gScore.get(edge.toNodeId) ?? Infinity;

      if (tentativeG < knownG) {
        gScore.set(edge.toNodeId, tentativeG);
        realDistance.set(edge.toNodeId, currentReal + edge.weight);
        previousNode.set(edge.toNodeId, currentNodeId);
        previousEdge.set(edge.toNodeId, edge);

        const h = useHeuristic
          ? computeHeuristicMeters(graph.nodes.get(edge.toNodeId), targetNode)
          : 0;
        openQueue.insert(edge.toNodeId, tentativeG + h);
      }
    }
  }

  return null;
}

function isDistinctEnough(candidateEdges, acceptedRoutes, similarityThreshold) {
  for (const accepted of acceptedRoutes) {
    const sim = computeRouteSimilarity(candidateEdges, accepted.pathEdges);
    if (sim > similarityThreshold) {
      return false;
    }
  }
  return true;
}

/**
 * Generates up to K (max 5) loopless, diverse alternative routes using
 * Yen's K-shortest loopless paths algorithm (with sampled spur points for large graphs)
 * and a penalty-guided fallback to discover distinct corridors when spurs overlap.
 */
export function findAlternativeRoutes(
  graph,
  startNodeId,
  endNodeId,
  {
    k = DEFAULT_K,
    similarityThreshold = DEFAULT_SIMILARITY_THRESHOLD,
    algorithm = "astar",
  } = {}
) {
  if (!graph?.nodes || !graph?.adjacency) {
    return { found: false, reason: "INVALID_GRAPH", routes: [] };
  }

  if (!graph.nodes.has(startNodeId) || !graph.nodes.has(endNodeId)) {
    return { found: false, reason: "INVALID_NODE", routes: [] };
  }

  const targetK = Math.min(Math.max(Math.trunc(Number(k) || DEFAULT_K), 1), MAX_K);
  const threshold = Math.min(Math.max(Number(similarityThreshold) || DEFAULT_SIMILARITY_THRESHOLD, 0.05), 0.99);

  const firstRoute = runConstrainedAStar(graph, startNodeId, endNodeId, {
    algorithm,
  });

  if (!firstRoute) {
    return { found: false, reason: "UNREACHABLE", routes: [] };
  }

  const accepted = [firstRoute];
  const seenSignatures = new Set([getPathSignature(firstRoute.pathEdges)]);
  const candidatePool = [];
  const candidateSignatures = new Set();

  if (targetK === 1 || startNodeId === endNodeId) {
    return { found: true, reason: "OK", routes: accepted };
  }

  // Phase 1: Yen's K-shortest loopless paths
  for (let routeIdx = 1; routeIdx < targetK; routeIdx += 1) {
    const prevRoute = accepted[routeIdx - 1];
    if (!prevRoute || prevRoute.pathNodeIds.length < 2) break;

    const totalSpurs = prevRoute.pathNodeIds.length - 1;
    const stride = Math.max(1, Math.floor(totalSpurs / MAX_SPUR_POINTS));

    for (let i = 0; i < totalSpurs; i += stride) {
      const spurNodeId = prevRoute.pathNodeIds[i];
      const rootNodeIds = prevRoute.pathNodeIds.slice(0, i + 1);
      const rootEdges = prevRoute.pathEdges.slice(0, i);

      const blockedNodes = new Set(rootNodeIds.slice(0, -1));
      const blockedEdgeKeys = new Set();

      for (const existing of accepted) {
        if (existing.pathNodeIds.length > i) {
          let sameRoot = true;
          for (let r = 0; r <= i; r += 1) {
            if (existing.pathNodeIds[r] !== rootNodeIds[r]) {
              sameRoot = false;
              break;
            }
          }
          if (sameRoot && existing.pathEdges[i]) {
            blockedEdgeKeys.add(getEdgeKey(existing.pathEdges[i]));
          }
        }
      }

      const spurResult = runConstrainedAStar(graph, spurNodeId, endNodeId, {
        blockedNodes,
        blockedEdgeKeys,
        algorithm,
      });

      if (!spurResult) continue;

      const combinedNodeIds = [...rootNodeIds.slice(0, -1), ...spurResult.pathNodeIds];
      const combinedEdges = [...rootEdges, ...spurResult.pathEdges];

      // Loopless check
      if (new Set(combinedNodeIds).size !== combinedNodeIds.length) {
        continue;
      }

      const sig = getPathSignature(combinedEdges);
      if (seenSignatures.has(sig) || candidateSignatures.has(sig)) {
        continue;
      }

      const totalDistanceMeters = combinedEdges.reduce(
        (sum, e) => sum + e.weight,
        0
      );

      candidateSignatures.add(sig);
      candidatePool.push({
        pathNodeIds: combinedNodeIds,
        pathEdges: combinedEdges,
        totalDistanceMeters,
        visitedCount: spurResult.visitedCount,
      });
    }

    candidatePool.sort((a, b) => a.totalDistanceMeters - b.totalDistanceMeters);

    let chosenIndex = -1;
    for (let c = 0; c < candidatePool.length; c += 1) {
      if (isDistinctEnough(candidatePool[c].pathEdges, accepted, threshold)) {
        chosenIndex = c;
        break;
      }
    }

    if (chosenIndex !== -1) {
      const [chosen] = candidatePool.splice(chosenIndex, 1);
      seenSignatures.add(getPathSignature(chosen.pathEdges));
      accepted.push(chosen);
    } else {
      break;
    }
  }

  // Phase 2: Penalty-guided A* fallback if Yen's local spurs exceeded similarity threshold
  if (accepted.length < targetK) {
    const penalizedRoadIds = new Set();
    for (let attempt = 0; attempt < targetK * 2 && accepted.length < targetK; attempt += 1) {
      for (const r of accepted) {
        for (const e of r.pathEdges) {
          penalizedRoadIds.add(e.roadId);
        }
      }

      const penaltyResult = runConstrainedAStar(graph, startNodeId, endNodeId, {
        penalizedRoadIds,
        penaltyFactor: 1.8 + attempt * 0.4,
        algorithm,
      });

      if (!penaltyResult) break;

      const sig = getPathSignature(penaltyResult.pathEdges);
      if (seenSignatures.has(sig)) continue;

      if (isDistinctEnough(penaltyResult.pathEdges, accepted, threshold)) {
        seenSignatures.add(sig);
        accepted.push(penaltyResult);
      }
    }
  }

  accepted.sort((a, b) => a.totalDistanceMeters - b.totalDistanceMeters);

  return {
    found: true,
    reason: "OK",
    routes: accepted.slice(0, targetK),
  };
}
