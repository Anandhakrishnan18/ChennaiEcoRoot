import prisma from "../lib/prisma.js";
import { roadGraphService } from "./road-graph.service.js";
import { runDijkstra } from "./algorithms/dijkstra.service.js";
import { runAStar } from "./algorithms/astar.service.js";
import { findAlternativeRoutes } from "./algorithms/alternative-routes.service.js";
import { reconstructRoute } from "./route-reconstruction.service.js";
import { buildRouteComparison } from "./route-comparison.service.js";
import {
  rankAlternativeRoutes,
  getRecommendedRoute,
} from "./route-ranking.service.js";
import {
  haversineDistanceMeters,
  isValidCoordinatePair,
} from "../utils/location.utils.js";

const DEFAULT_MAX_SNAP_DISTANCE_METERS = 1500;

function createRouteError(publicMessage, statusCode) {
  const error = new Error(publicMessage);
  error.publicMessage = publicMessage;
  error.statusCode = statusCode;
  return error;
}

/**
 * Finds the nearest active road-network node within maxSnapDistanceMeters.
 */
export function findNearestRoadNode(
  graph,
  latitude,
  longitude,
  maxSnapDistanceMeters = DEFAULT_MAX_SNAP_DISTANCE_METERS
) {
  let nearest = null;
  let minDistance = Infinity;

  for (const node of graph.nodes.values()) {
    const dist = haversineDistanceMeters(
      latitude,
      longitude,
      node.latitude,
      node.longitude
    );
    if (dist < minDistance) {
      minDistance = dist;
      nearest = node;
    }
  }

  if (!nearest || minDistance > maxSnapDistanceMeters) {
    return null;
  }

  return {
    node: nearest,
    snapDistanceMeters: Math.round(minDistance),
  };
}

async function resolveEndpoint(endpoint) {
  if (endpoint?.locationId !== undefined && endpoint?.locationId !== null) {
    const loc = await prisma.location.findUnique({
      where: { id: endpoint.locationId },
      select: { id: true, name: true, latitude: true, longitude: true },
    });
    if (!loc) {
      throw createRouteError(
        `Location ID ${endpoint.locationId} was not found.`,
        404
      );
    }
    return {
      name: loc.name,
      latitude: Number(loc.latitude),
      longitude: Number(loc.longitude),
    };
  }

  const lat = Number(endpoint?.latitude);
  const lng = Number(endpoint?.longitude);
  if (!isValidCoordinatePair(lat, lng)) {
    throw createRouteError("Valid endpoint coordinates are required.", 400);
  }

  return {
    name: endpoint?.name || "Selected Point",
    latitude: lat,
    longitude: lng,
  };
}

/**
 * Orchestrates road-network graph loading, nearest-node snapping,
 * shortest-path calculation (Dijkstra / A*), and route reconstruction.
 */
export const routeService = {
  async calculateRoute({
    origin,
    destination,
    algorithm = "dijkstra",
    maxSnapDistanceMeters = DEFAULT_MAX_SNAP_DISTANCE_METERS,
  }) {
    const normalizedAlgo = String(algorithm).toLowerCase();
    if (normalizedAlgo !== "dijkstra" && normalizedAlgo !== "astar") {
      throw createRouteError(
        "Unsupported routing algorithm. Choose 'dijkstra' or 'astar'.",
        400
      );
    }

    const [originPoint, destinationPoint] = await Promise.all([
      resolveEndpoint(origin),
      resolveEndpoint(destination),
    ]);

    const graph = await roadGraphService.getRoadGraph();

    if (graph.nodeCount === 0 || graph.edgeCount === 0) {
      throw createRouteError(
        "No road-network data is available in the database. Road nodes and segments must be imported before calculating routes.",
        422
      );
    }

    const originSnap = findNearestRoadNode(
      graph,
      originPoint.latitude,
      originPoint.longitude,
      maxSnapDistanceMeters
    );

    if (!originSnap) {
      throw createRouteError(
        `No road-network node found within ${maxSnapDistanceMeters}m of the starting location.`,
        422
      );
    }

    const destinationSnap = findNearestRoadNode(
      graph,
      destinationPoint.latitude,
      destinationPoint.longitude,
      maxSnapDistanceMeters
    );

    if (!destinationSnap) {
      throw createRouteError(
        `No road-network node found within ${maxSnapDistanceMeters}m of the destination.`,
        422
      );
    }

    const result =
      normalizedAlgo === "astar"
        ? runAStar(graph, originSnap.node.id, destinationSnap.node.id)
        : runDijkstra(graph, originSnap.node.id, destinationSnap.node.id);

    if (!result.found) {
      throw createRouteError(
        "No valid road path exists between the selected starting location and destination.",
        404
      );
    }

    const roadIds = result.pathEdges.map((e) => e.roadId).filter(Boolean);
    if (roadIds.length > 0) {
      const geomRows = await prisma.road.findMany({
        where: { id: { in: roadIds } },
        select: { id: true, geometry: true },
      });
      const geomMap = new Map(geomRows.map((r) => [r.id, r.geometry]));
      for (const edge of result.pathEdges) {
        if (!edge.geometry && geomMap.has(edge.roadId)) {
          edge.geometry = geomMap.get(edge.roadId);
        }
      }
    }

    const reconstructed = reconstructRoute(graph, result);

    return {
      ...reconstructed,
      origin: {
        ...originPoint,
        snappedNodeId: originSnap.node.id,
        snapDistanceMeters: originSnap.snapDistanceMeters,
      },
      destination: {
        ...destinationPoint,
        snappedNodeId: destinationSnap.node.id,
        snapDistanceMeters: destinationSnap.snapDistanceMeters,
      },
    };
  },

  async calculateAlternativeRoutes({
    origin,
    destination,
    algorithm = "astar",
    k = 3,
    similarityThreshold = 0.75,
    maxSnapDistanceMeters = DEFAULT_MAX_SNAP_DISTANCE_METERS,
    weights,
  }) {
    const normalizedAlgo = String(algorithm).toLowerCase();
    if (normalizedAlgo !== "dijkstra" && normalizedAlgo !== "astar") {
      throw createRouteError(
        "Unsupported routing algorithm. Choose 'dijkstra' or 'astar'.",
        400
      );
    }

    const [originPoint, destinationPoint] = await Promise.all([
      resolveEndpoint(origin),
      resolveEndpoint(destination),
    ]);

    const graph = await roadGraphService.getRoadGraph();

    if (graph.nodeCount === 0 || graph.edgeCount === 0) {
      throw createRouteError(
        "No road-network data is available in the database. Road nodes and segments must be imported before calculating routes.",
        422
      );
    }

    const originSnap = findNearestRoadNode(
      graph,
      originPoint.latitude,
      originPoint.longitude,
      maxSnapDistanceMeters
    );

    if (!originSnap) {
      throw createRouteError(
        `No road-network node found within ${maxSnapDistanceMeters}m of the starting location.`,
        422
      );
    }

    const destinationSnap = findNearestRoadNode(
      graph,
      destinationPoint.latitude,
      destinationPoint.longitude,
      maxSnapDistanceMeters
    );

    if (!destinationSnap) {
      throw createRouteError(
        `No road-network node found within ${maxSnapDistanceMeters}m of the destination.`,
        422
      );
    }

    const altResult = findAlternativeRoutes(
      graph,
      originSnap.node.id,
      destinationSnap.node.id,
      {
        k,
        similarityThreshold,
        algorithm: normalizedAlgo,
      }
    );

    if (!altResult.found || altResult.routes.length === 0) {
      throw createRouteError(
        "No valid road path exists between the selected starting location and destination.",
        404
      );
    }

    // Batch-load road geometry only for the final selected alternative candidates
    const allRoadIds = new Set();
    for (const candidate of altResult.routes) {
      for (const edge of candidate.pathEdges) {
        if (edge.roadId) allRoadIds.add(edge.roadId);
      }
    }

    if (allRoadIds.size > 0) {
      const geomRows = await prisma.road.findMany({
        where: { id: { in: Array.from(allRoadIds) } },
        select: { id: true, geometry: true },
      });
      const geomMap = new Map(geomRows.map((r) => [r.id, r.geometry]));
      for (const candidate of altResult.routes) {
        for (const edge of candidate.pathEdges) {
          if (!edge.geometry && geomMap.has(edge.roadId)) {
            edge.geometry = geomMap.get(edge.roadId);
          }
        }
      }
    }

    const reconstructedList = altResult.routes.map((candidate) =>
      reconstructRoute(graph, {
        ...candidate,
        algorithm: normalizedAlgo,
      })
    );

    const comparedRoutes = buildRouteComparison(
      reconstructedList,
      altResult.routes
    );

    const rankedRoutes = rankAlternativeRoutes(comparedRoutes, { weights });
    const recommendedRoute = getRecommendedRoute(rankedRoutes);

    return {
      origin: {
        ...originPoint,
        snappedNodeId: originSnap.node.id,
        snapDistanceMeters: originSnap.snapDistanceMeters,
      },
      destination: {
        ...destinationPoint,
        snappedNodeId: destinationSnap.node.id,
        snapDistanceMeters: destinationSnap.snapDistanceMeters,
      },
      algorithm: normalizedAlgo,
      routes: rankedRoutes,
      recommendedRoute,
      route: recommendedRoute || rankedRoutes[0] || null,
    };
  },
};
