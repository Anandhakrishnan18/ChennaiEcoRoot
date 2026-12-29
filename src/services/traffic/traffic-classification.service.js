/**
 * Traffic classification engine.
 * Initial configurable speed-ratio thresholds; never turns UNKNOWN into FREE_FLOW.
 */

export const TRAFFIC_CLASSIFICATIONS = {
  FREE_FLOW: "FREE_FLOW",
  LIGHT: "LIGHT",
  MODERATE: "MODERATE",
  HEAVY: "HEAVY",
  SEVERE: "SEVERE",
  UNKNOWN: "UNKNOWN",
};

export const DEFAULT_SPEED_RATIO_THRESHOLDS = {
  freeFlow: 0.85,
  light: 0.70,
  moderate: 0.50,
  heavy: 0.30,
};

const SEVERITY_MAP = {
  FREE_FLOW: { level: 0, label: "Free Flow", color: "#16834A" },
  LIGHT: { level: 1, label: "Light Traffic", color: "#65A30D" },
  MODERATE: { level: 2, label: "Moderate Congestion", color: "#EAB308" },
  HEAVY: { level: 3, label: "Heavy Congestion", color: "#EA580C" },
  SEVERE: { level: 4, label: "Severe Congestion", color: "#DC2626" },
  UNKNOWN: { level: -1, label: "Unknown", color: "#94A3B8" },
};

export function calculateSpeedRatio(currentSpeedKmh, freeFlowSpeedKmh) {
  const curr = Number(currentSpeedKmh);
  const free = Number(freeFlowSpeedKmh);

  if (!Number.isFinite(curr) || !Number.isFinite(free) || curr < 0 || free <= 0) {
    return null;
  }

  return Number(Math.min(1.5, curr / free).toFixed(4));
}

export function calculateCongestionLevel(
  speedRatio,
  thresholds = DEFAULT_SPEED_RATIO_THRESHOLDS
) {
  if (typeof speedRatio !== "number" || !Number.isFinite(speedRatio) || speedRatio < 0) {
    return TRAFFIC_CLASSIFICATIONS.UNKNOWN;
  }

  if (speedRatio >= thresholds.freeFlow) return TRAFFIC_CLASSIFICATIONS.FREE_FLOW;
  if (speedRatio >= thresholds.light) return TRAFFIC_CLASSIFICATIONS.LIGHT;
  if (speedRatio >= thresholds.moderate) return TRAFFIC_CLASSIFICATIONS.MODERATE;
  if (speedRatio >= thresholds.heavy) return TRAFFIC_CLASSIFICATIONS.HEAVY;
  return TRAFFIC_CLASSIFICATIONS.SEVERE;
}

export function classifyTrafficCondition(
  observation,
  thresholds = DEFAULT_SPEED_RATIO_THRESHOLDS
) {
  if (!observation || typeof observation !== "object") {
    return {
      classification: TRAFFIC_CLASSIFICATIONS.UNKNOWN,
      speedRatio: null,
    };
  }

  const speedRatio = calculateSpeedRatio(
    observation.currentSpeedKmh,
    observation.freeFlowSpeedKmh
  );

  if (speedRatio !== null) {
    return {
      classification: calculateCongestionLevel(speedRatio, thresholds),
      speedRatio,
    };
  }

  if (
    observation.classification &&
    Object.values(TRAFFIC_CLASSIFICATIONS).includes(observation.classification)
  ) {
    return {
      classification: observation.classification,
      speedRatio: null,
    };
  }

  return {
    classification: TRAFFIC_CLASSIFICATIONS.UNKNOWN,
    speedRatio: null,
  };
}

export function getTrafficSeverity(classification) {
  return SEVERITY_MAP[classification] || SEVERITY_MAP.UNKNOWN;
}
