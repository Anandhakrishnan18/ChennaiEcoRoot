import { z } from "zod";

/**
 * Shared Zod validation schemas for API route handlers and forms.
 */
export const coordinateSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});

export const idParamSchema = z.coerce
  .number({ invalid_type_error: "ID must be a valid number." })
  .int("ID must be an integer.")
  .positive("ID must be a positive integer.");

export const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const locationTypeEnum = z.enum([
  "LANDMARK",
  "BUS_TERMINAL",
  "RAILWAY_STATION",
  "METRO_STATION",
  "JUNCTION",
  "LOCALITY",
  "USER_PLACE",
  "OTHER",
]);

export const locationQuerySchema = paginationSchema.extend({
  search: z.string().trim().max(200).optional(),
  area: z.string().trim().max(120).optional(),
  locationType: locationTypeEnum.optional(),
});

export const shortcutQuerySchema = paginationSchema.extend({
  verificationStatus: z.enum(["PENDING", "VERIFIED", "REJECTED"]).optional(),
  accessibilityStatus: z
    .enum(["PUBLIC", "RESTRICTED", "PRIVATE", "TEMPORARILY_UNAVAILABLE"])
    .optional(),
});

export const userReportCreateSchema = z.object({
  userId: z.string().trim().min(1, "User ID is required.").max(64),
  reportType: z.enum([
    "TRAFFIC",
    "ROAD_BLOCKAGE",
    "SHORTCUT",
    "ROAD_DAMAGE",
    "OTHER",
  ]),
  roadId: z.number().int().positive().nullable().optional(),
  locationId: z.number().int().positive().nullable().optional(),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  title: z.string().trim().min(3, "Title must be at least 3 characters.").max(200),
  description: z
    .string()
    .trim()
    .min(5, "Description must be at least 5 characters.")
    .max(2000),
});

export const userPreferenceQuerySchema = z.object({
  userId: z.string().trim().min(1, "User ID is required.").max(64),
});

export const userPreferenceUpdateSchema = z
  .object({
    userId: z.string().trim().min(1, "User ID is required.").max(64),
    preferredTransportMode: z
      .enum(["WALKING", "TWO_WHEELER", "CAR", "BUS", "MULTIMODAL"])
      .optional(),
    preferredRoutePriority: z
      .enum(["FASTEST", "SHORTEST", "BALANCED", "ECO_FRIENDLY"])
      .optional(),
    avoidTolls: z.boolean().optional(),
    avoidRestrictedRoads: z.boolean().optional(),
  })
  .refine(
    (data) =>
      data.preferredTransportMode !== undefined ||
      data.preferredRoutePriority !== undefined ||
      data.avoidTolls !== undefined ||
      data.avoidRestrictedRoads !== undefined,
    { message: "At least one preference field must be provided to update." }
  );

export const geocodingQuerySchema = z.object({
  q: z
    .string()
    .trim()
    .min(2, "Search query must be at least 2 characters.")
    .max(150, "Search query is too long."),
  limit: z.coerce.number().int().min(1).max(10).default(5),
});

export const selectedLocationSaveSchema = z.object({
  name: z.string().trim().min(1, "Location name is required.").max(200),
  description: z.string().trim().max(1000).nullable().optional(),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  address: z.string().trim().max(500).default(""),
  area: z.string().trim().min(1).max(120).default("Chennai"),
  city: z.string().trim().min(1).max(100).default("Chennai"),
  postalCode: z.string().trim().max(20).nullable().optional(),
  locationType: locationTypeEnum.default("USER_PLACE"),
});

const routeEndpointSchema = z
  .object({
    locationId: z.number().int().positive().optional(),
    name: z.string().trim().max(200).optional(),
    latitude: z.number().min(-90).max(90).optional(),
    longitude: z.number().min(-180).max(180).optional(),
  })
  .refine(
    (ep) =>
      ep.locationId !== undefined ||
      (ep.latitude !== undefined && ep.longitude !== undefined),
    {
      message:
        "Endpoint must provide either a valid locationId or latitude/longitude coordinates.",
    }
  );

const rankingWeightsSchema = z
  .object({
    distance: z.number().min(0),
    travelTime: z.number().min(0),
    roadQuality: z.number().min(0),
    eco: z.number().min(0),
  })
  .refine(
    (w) => {
      const sum = w.distance + w.travelTime + w.roadQuality + w.eco;
      return Math.abs(sum - 1) <= 0.001 || Math.abs(sum - 100) <= 0.1;
    },
    { message: "Ranking weights must sum to 1.0 (or 100%)." }
  );

export const routeCalculateSchema = z.object({
  origin: routeEndpointSchema,
  destination: routeEndpointSchema,
  algorithm: z.enum(["dijkstra", "astar"]).default("astar"),
  k: z.number().int().min(1).max(5).default(3),
  similarityThreshold: z.number().min(0.05).max(0.95).default(0.75),
  maxSnapDistanceMeters: z.number().int().min(50).max(10000).optional(),
  weights: rankingWeightsSchema.optional(),
});

const walkingWeightsSchema = z
  .object({
    distance: z.number().min(0),
    infrastructure: z.number().min(0),
    surface: z.number().min(0),
    suitability: z.number().min(0),
  })
  .refine(
    (w) => {
      const sum = w.distance + w.infrastructure + w.surface + w.suitability;
      return Math.abs(sum - 1) <= 0.001 || Math.abs(sum - 100) <= 0.1;
    },
    { message: "Walking ranking weights must sum to 1.0 (or 100%)." }
  );

export const walkingRouteSchema = z.object({
  origin: routeEndpointSchema,
  destination: routeEndpointSchema,
  k: z.number().int().min(1).max(5).default(3),
  similarityThreshold: z.number().min(0.05).max(0.95).default(0.75),
  maxSnapDistanceMeters: z.number().int().min(50).max(10000).optional(),
  walkingSpeedKmh: z.number().min(2).max(10).optional(),
  weights: walkingWeightsSchema.optional(),
});

export const trafficRouteSchema = z.object({
  origin: routeEndpointSchema,
  destination: routeEndpointSchema,
  algorithm: z.enum(["dijkstra", "astar"]).default("astar"),
  k: z.number().int().min(1).max(5).default(3),
  similarityThreshold: z.number().min(0.05).max(0.95).default(0.75),
  trafficAware: z.boolean().default(true),
  avoidClosures: z.boolean().default(true),
  maxSnapDistanceMeters: z.number().int().min(50).max(10000).optional(),
  weights: rankingWeightsSchema.optional(),
});

export const communityCategoryEnum = z.enum([
  "POTHOLE",
  "DAMAGED_ROAD",
  "WATERLOGGING",
  "FLOODING",
  "ROAD_CONSTRUCTION",
  "FALLEN_TREE",
  "ROAD_OBSTRUCTION",
  "BROKEN_STREETLIGHT",
  "BLOCKED_FOOTPATH",
  "PEDESTRIAN_HAZARD",
  "OTHER",
]);

export const communitySeverityEnum = z.enum([
  "LOW",
  "MODERATE",
  "HIGH",
  "CRITICAL",
]);

export const communityReportCreateSchema = z.object({
  userId: z.string().trim().max(64).nullable().optional(),
  category: communityCategoryEnum,
  severity: communitySeverityEnum.default("MODERATE"),
  title: z.string().trim().min(3, "Title must be at least 3 characters.").max(200),
  description: z
    .string()
    .trim()
    .min(5, "Description must be at least 5 characters.")
    .max(2000),
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
});

export const communityReportConfirmSchema = z.object({
  userId: z.string().trim().min(1, "User ID is required for confirmation.").max(100),
  confirmationType: z.enum(["STILL_PRESENT", "RESOLVED", "INCORRECT"]),
});

export const communityReportDecisionSchema = z.object({
  notes: z.string().trim().max(1000).optional(),
});

export const communityReportPatchSchema = z.object({
  reportStatus: z.enum(["OPEN", "INVESTIGATING", "RESOLVED", "CLOSED"]),
});
