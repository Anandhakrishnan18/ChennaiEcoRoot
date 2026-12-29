import { z } from "zod";
import prisma from "@/lib/prisma";
import { apiSuccess, apiError, handleApiError } from "@/lib/api-response";

export const dynamic = "force-dynamic";

const querySchema = z.object({
  classification: z
    .enum(["FREE_FLOW", "LIGHT", "MODERATE", "HEAVY", "SEVERE", "UNKNOWN"])
    .optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const parsed = querySchema.safeParse({
      classification: searchParams.get("classification") ?? undefined,
      page: searchParams.get("page") ?? undefined,
      limit: searchParams.get("limit") ?? undefined,
    });

    if (!parsed.success) {
      return apiError(
        "Invalid traffic conditions query parameters.",
        400,
        parsed.error.flatten().fieldErrors
      );
    }

    const latestSnapshot = await prisma.trafficSnapshot.findFirst({
      where: { isLatestValid: true },
      orderBy: { observedAt: "desc" },
      select: { id: true, observedAt: true, expiresAt: true, provider: true },
    });

    if (!latestSnapshot) {
      return apiSuccess({
        items: [],
        snapshot: null,
        pagination: {
          page: parsed.data.page,
          limit: parsed.data.limit,
          total: 0,
          totalPages: 1,
        },
      });
    }

    const where = {
      snapshotId: latestSnapshot.id,
      ...(parsed.data.classification
        ? { classification: parsed.data.classification }
        : {}),
    };

    const skip = (parsed.data.page - 1) * parsed.data.limit;

    const [items, total] = await Promise.all([
      prisma.roadTrafficCondition.findMany({
        where,
        skip,
        take: parsed.data.limit,
        orderBy: { observedAt: "desc" },
        include: {
          road: {
            select: { id: true, name: true, roadType: true, geometry: true },
          },
        },
      }),
      prisma.roadTrafficCondition.count({ where }),
    ]);

    return apiSuccess({
      snapshot: latestSnapshot,
      items,
      pagination: {
        page: parsed.data.page,
        limit: parsed.data.limit,
        total,
        totalPages: Math.ceil(total / parsed.data.limit) || 1,
      },
    });
  } catch (error) {
    return handleApiError(error, "Failed to retrieve traffic conditions.");
  }
}
