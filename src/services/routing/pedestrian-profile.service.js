/**
 * Pedestrian routing profile service.
 * Evaluates OSM highway classifications, access tags, sidewalks, and surfaces
 * without assuming every road is pedestrian-suitable.
 */

const PREFERRED_PEDESTRIAN_HIGHWAYS = new Set([
  "footway",
  "pedestrian",
  "path",
  "steps",
  "living_street",
]);

const SHARED_LOCAL_HIGHWAYS = new Set([
  "residential",
  "unclassified",
  "service",
]);

const SHARED_COLLECTOR_HIGHWAYS = new Set(["tertiary", "tertiary_link"]);

const ARTERIAL_HIGHWAYS = new Set([
  "primary",
  "primary_link",
  "secondary",
  "secondary_link",
  "trunk",
  "trunk_link",
]);

const PROHIBITED_HIGHWAYS = new Set(["motorway", "motorway_link"]);

const PROHIBITED_ACCESS_VALUES = new Set(["no", "private"]);
const EXPLICIT_PEDESTRIAN_ALLOW = new Set([
  "yes",
  "designated",
  "permissive",
  "customers",
]);
const POSITIVE_SIDEWALK_VALUES = new Set([
  "both",
  "left",
  "right",
  "yes",
  "separate",
]);

export const PEDESTRIAN_COST_FACTORS = {
  PREFERRED_PEDESTRIAN: 1.0,
  SHARED_LOCAL: 1.05,
  SHARED_COLLECTOR: 1.12,
  ARTERIAL_WITH_SIDEWALK: 1.18,
  ARTERIAL_SHARED: 1.38,
};

function getNormalizedTag(road, key) {
  const val = road?.osmTags?.[key];
  return typeof val === "string" ? val.trim().toLowerCase() : "";
}

/**
 * Evaluates pedestrian-specific restrictions on a road segment.
 */
export function getPedestrianRestrictions(road) {
  if (!road) {
    return { prohibited: true, reason: "MISSING_ROAD" };
  }

  if (road.isAccessible === false) {
    return { prohibited: true, reason: "ROAD_INACCESSIBLE" };
  }

  const highway = String(road.osmHighwayTag || "").trim().toLowerCase();
  const roadType = String(road.roadType || "").trim().toUpperCase();

  if (PROHIBITED_HIGHWAYS.has(highway)) {
    return { prohibited: true, reason: "MOTORWAY_PROHIBITED" };
  }

  const footTag = getNormalizedTag(road, "foot");
  const accessTag = getNormalizedTag(road, "access");
  const onewayFoot = getNormalizedTag(road, "oneway:foot");

  if (PROHIBITED_ACCESS_VALUES.has(footTag)) {
    return { prohibited: true, reason: `FOOT_${footTag.toUpperCase()}` };
  }

  if (
    PROHIBITED_ACCESS_VALUES.has(accessTag) &&
    !EXPLICIT_PEDESTRIAN_ALLOW.has(footTag)
  ) {
    return { prohibited: true, reason: `ACCESS_${accessTag.toUpperCase()}` };
  }

  // Vehicle highway=path with foot=no was already caught above.
  // Check pedestrian-specific one-way (vehicle oneway does not block pedestrians).
  let forwardAllowed = true;
  let reverseAllowed = true;
  if (onewayFoot === "yes" || onewayFoot === "1" || onewayFoot === "true") {
    reverseAllowed = false;
  } else if (onewayFoot === "-1" || onewayFoot === "reverse") {
    forwardAllowed = false;
  }

  if (roadType === "HIGHWAY" && !highway && !EXPLICIT_PEDESTRIAN_ALLOW.has(footTag)) {
    // Unknown highway tag marked HIGHWAY without explicit foot access
    return { prohibited: false, forwardAllowed, reverseAllowed, reason: "SHARED_HIGHWAY" };
  }

  return {
    prohibited: false,
    forwardAllowed,
    reverseAllowed,
    reason: "ALLOWED",
  };
}

export function isPedestrianAccessible(road) {
  return !getPedestrianRestrictions(road).prohibited;
}

export function classifyPedestrianPath(road) {
  if (!isPedestrianAccessible(road)) {
    return "PROHIBITED";
  }

  const highway = String(road?.osmHighwayTag || "").trim().toLowerCase();
  const roadType = String(road?.roadType || "").trim().toUpperCase();
  const sidewalk = getNormalizedTag(road, "sidewalk");
  const foot = getNormalizedTag(road, "foot");

  if (
    PREFERRED_PEDESTRIAN_HIGHWAYS.has(highway) ||
    roadType === "PEDESTRIAN_PATH"
  ) {
    return "PREFERRED_PEDESTRIAN";
  }

  if (
    SHARED_LOCAL_HIGHWAYS.has(highway) ||
    roadType === "LOCAL_STREET" ||
    roadType === "SHORTCUT" ||
    roadType === "SERVICE_ROAD"
  ) {
    return "SHARED_LOCAL";
  }

  if (SHARED_COLLECTOR_HIGHWAYS.has(highway) || roadType === "COLLECTOR") {
    return "SHARED_COLLECTOR";
  }

  if (
    ARTERIAL_HIGHWAYS.has(highway) ||
    roadType === "ARTERIAL" ||
    roadType === "SUB_ARTERIAL" ||
    roadType === "HIGHWAY"
  ) {
    if (
      POSITIVE_SIDEWALK_VALUES.has(sidewalk) ||
      EXPLICIT_PEDESTRIAN_ALLOW.has(foot)
    ) {
      return "ARTERIAL_WITH_SIDEWALK";
    }
    return "ARTERIAL_SHARED";
  }

  return "SHARED_LOCAL";
}

export function getPedestrianAccess(road) {
  const restrictions = getPedestrianRestrictions(road);
  const category = classifyPedestrianPath(road);

  return {
    accessible: !restrictions.prohibited,
    bidirectional:
      !restrictions.prohibited &&
      restrictions.forwardAllowed &&
      restrictions.reverseAllowed,
    forwardAllowed: !restrictions.prohibited && Boolean(restrictions.forwardAllowed),
    reverseAllowed: !restrictions.prohibited && Boolean(restrictions.reverseAllowed),
    reason: restrictions.reason,
    category,
  };
}

export function getPedestrianRoadCost(road) {
  const access = getPedestrianAccess(road);
  const baseDistanceMeters = Number(road?.distanceMeters ?? 0);

  if (!access.accessible || !Number.isFinite(baseDistanceMeters) || baseDistanceMeters <= 0) {
    return {
      accessible: false,
      baseDistanceMeters: 0,
      weightedCostMeters: Infinity,
      penaltyFactor: Infinity,
      category: "PROHIBITED",
    };
  }

  const penaltyFactor =
    PEDESTRIAN_COST_FACTORS[access.category] ??
    PEDESTRIAN_COST_FACTORS.SHARED_LOCAL;

  return {
    accessible: true,
    baseDistanceMeters,
    weightedCostMeters: Number((baseDistanceMeters * penaltyFactor).toFixed(2)),
    penaltyFactor,
    category: access.category,
  };
}
