import prisma from "@/lib/prisma";
import { apiSuccess, apiError } from "@/lib/api-response";

export const dynamic = "force-dynamic";

/**
 * GET /api/health
 * Verifies API availability and MySQL database connectivity via Prisma.
 */
export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return apiSuccess({
      status: "ok",
      database: "connected",
      message: "API and MySQL database connection are healthy.",
    });
  } catch (error) {
    console.error("[Health Check Error]", error?.name || "Error", error?.code || "");
    return apiError("Database connection check failed.", 503, {
      status: "degraded",
      database: "disconnected",
    });
  }
}
