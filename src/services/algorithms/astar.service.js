import { MinPriorityQueue } from "../../utils/priority-queue.js";
import {
  haversineDistanceMeters,
  isValidCoordinatePair,
} from "../../utils/location.utils.js";

/**
 * Conservative Haversine heuristic in meters (same unit as road distanceMeters).
 * Note: For physically valid road segments (distanceMeters >= geodesic distance),
 * straight-line Haversine distance never overestimates remaining road distance.
 * Falls back to 0 if coordinates are missing so admissibility is preserved.
 */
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

function reconstructNodePath(startNodeId, endNodeId, previousNode, previousEdge) {
  const pathNodeIds = [];
  const pathEdges = [];
  let current = endNodeId;

  while (current !== undefined) {
    pathNodeIds.push(current);
    if (current === startNodeId) {
      break;
    }
    const edge = previousEdge.get(current);
    if (edge) {
      pathEdges.push(edge);
    }
    current = previousNode.get(current);
  }

  pathNodeIds.reverse();
  pathEdges.reverse();

  return { pathNodeIds, pathEdges };
}

/**
 * A* shortest-path search using road distance as g(n) and Haversine distance as h(n).
 * Independent of Next.js request/response objects.
 */
export function runAStar(graph, startNodeId, endNodeId) {
  if (!graph?.nodes || !graph?.adjacency) {
    return {
      found: false,
      reason: "INVALID_GRAPH",
      algorithm: "astar",
      pathNodeIds: [],
      pathEdges: [],
      totalDistanceMeters: null,
      visitedCount: 0,
    };
  }

  if (!graph.nodes.has(startNodeId) || !graph.nodes.has(endNodeId)) {
    return {
      found: false,
      reason: "INVALID_NODE",
      algorithm: "astar",
      pathNodeIds: [],
      pathEdges: [],
      totalDistanceMeters: null,
      visitedCount: 0,
    };
  }

  if (startNodeId === endNodeId) {
    return {
      found: true,
      reason: "OK",
      algorithm: "astar",
      pathNodeIds: [startNodeId],
      pathEdges: [],
      totalDistanceMeters: 0,
      visitedCount: 1,
    };
  }

  const targetNode = graph.nodes.get(endNodeId);
  const gScore = new Map();
  const previousNode = new Map();
  const previousEdge = new Map();
  const closedSet = new Set();
  const openQueue = new MinPriorityQueue();

  gScore.set(startNodeId, 0);
  const startH = computeHeuristicMeters(graph.nodes.get(startNodeId), targetNode);
  openQueue.insert(startNodeId, startH);

  while (!openQueue.isEmpty()) {
    const current = openQueue.extractMin();
    if (!current) break;

    const currentNodeId = current.value;
    if (closedSet.has(currentNodeId)) {
      continue;
    }
    closedSet.add(currentNodeId);

    if (currentNodeId === endNodeId) {
      const { pathNodeIds, pathEdges } = reconstructNodePath(
        startNodeId,
        endNodeId,
        previousNode,
        previousEdge
      );
      return {
        found: true,
        reason: "OK",
        algorithm: "astar",
        pathNodeIds,
        pathEdges,
        totalDistanceMeters: gScore.get(endNodeId),
        visitedCount: closedSet.size,
      };
    }

    const currentG = gScore.get(currentNodeId) ?? Infinity;
    const neighbors = graph.adjacency.get(currentNodeId) || [];

    for (const edge of neighbors) {
      if (closedSet.has(edge.toNodeId)) {
        continue;
      }
      if (typeof edge.weight !== "number" || !Number.isFinite(edge.weight) || edge.weight < 0) {
        continue;
      }

      const tentativeG = currentG + edge.weight;
      const knownG = gScore.get(edge.toNodeId) ?? Infinity;

      if (tentativeG < knownG) {
        gScore.set(edge.toNodeId, tentativeG);
        previousNode.set(edge.toNodeId, currentNodeId);
        previousEdge.set(edge.toNodeId, edge);

        const neighborH = computeHeuristicMeters(
          graph.nodes.get(edge.toNodeId),
          targetNode
        );
        openQueue.insert(edge.toNodeId, tentativeG + neighborH);
      }
    }
  }

  return {
    found: false,
    reason: "UNREACHABLE",
    algorithm: "astar",
    pathNodeIds: [],
    pathEdges: [],
    totalDistanceMeters: null,
    visitedCount: closedSet.size,
  };
}
