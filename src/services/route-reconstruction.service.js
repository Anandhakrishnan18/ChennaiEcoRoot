import { isValidCoordinatePair } from "../utils/location.utils.js";

/**
 * Extracts [lat, lng] points from stored road geometry (GeoJSON LineString or
 * array of [lng, lat] / [lat, lng] pairs) when available.
 */
function extractEdgeCoordinates(edge) {
  const geom = edge?.geometry;
  if (!geom) return null;

  let rawCoords = null;
  if (geom.type === "LineString" && Array.isArray(geom.coordinates)) {
    // GeoJSON coordinates are [longitude, latitude]
    rawCoords = geom.coordinates.map((pt) =>
      Array.isArray(pt) && pt.length >= 2 ? [Number(pt[1]), Number(pt[0])] : null
    );
  } else if (Array.isArray(geom)) {
    rawCoords = geom.map((pt) =>
      Array.isArray(pt) && pt.length >= 2 ? [Number(pt[0]), Number(pt[1])] : null
    );
  }

  if (!rawCoords) return null;
  const valid = rawCoords.filter(
    (pt) => pt && isValidCoordinatePair(pt[0], pt[1])
  );

  if (valid.length < 2) return null;
  return edge.reversed ? [...valid].reverse() : valid;
}

/**
 * Converts a shortest-path algorithm result into a structured route object
 * with ordered node IDs, road segment IDs, and map coordinates.
 */
export function reconstructRoute(graph, result) {
  const nodeIds = result.pathNodeIds || [];
  const edges = result.pathEdges || [];

  const roadSegmentIds = edges.map((e) => e.roadId);
  const segments = edges.map((e) => ({
    roadId: e.roadId,
    name: e.name,
    roadType: e.roadType,
    fromNodeId: e.fromNodeId,
    toNodeId: e.toNodeId,
    distanceMeters: e.weight,
    isOneWay: e.isOneWay,
  }));

  const coordinates = [];

  if (edges.length > 0) {
    for (const edge of edges) {
      const edgeCoords = extractEdgeCoordinates(edge);
      if (edgeCoords) {
        for (const pt of edgeCoords) {
          const prev = coordinates[coordinates.length - 1];
          if (!prev || prev[0] !== pt[0] || prev[1] !== pt[1]) {
            coordinates.push(pt);
          }
        }
      } else {
        const fromNode = graph.nodes.get(edge.fromNodeId);
        const toNode = graph.nodes.get(edge.toNodeId);
        if (fromNode) {
          const pt = [fromNode.latitude, fromNode.longitude];
          const prev = coordinates[coordinates.length - 1];
          if (!prev || prev[0] !== pt[0] || prev[1] !== pt[1]) {
            coordinates.push(pt);
          }
        }
        if (toNode) {
          const pt = [toNode.latitude, toNode.longitude];
          const prev = coordinates[coordinates.length - 1];
          if (!prev || prev[0] !== pt[0] || prev[1] !== pt[1]) {
            coordinates.push(pt);
          }
        }
      }
    }
  } else if (nodeIds.length === 1) {
    const singleNode = graph.nodes.get(nodeIds[0]);
    if (singleNode) {
      coordinates.push([singleNode.latitude, singleNode.longitude]);
    }
  }

  const totalDistanceMeters = Math.round(result.totalDistanceMeters ?? 0);

  return {
    algorithm: result.algorithm,
    nodeIds,
    roadSegmentIds,
    segments,
    coordinates,
    totalDistanceMeters,
    totalDistanceKm: Number((totalDistanceMeters / 1000).toFixed(2)),
    visitedCount: result.visitedCount,
  };
}
