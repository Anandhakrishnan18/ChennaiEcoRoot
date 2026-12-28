import { z } from "zod";

/**
 * Shared Zod validation schemas for API route handlers and forms.
 * Feature-specific schemas will be added as endpoints are implemented.
 */
export const coordinateSchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
});
