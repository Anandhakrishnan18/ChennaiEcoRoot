import prisma from "@/lib/prisma";

function createServiceError(publicMessage, statusCode) {
  const err = new Error(publicMessage);
  err.publicMessage = publicMessage;
  err.statusCode = statusCode;
  return err;
}

/**
 * User report service layer.
 * Validates referenced entities and stores reports as PENDING.
 */
export const reportService = {
  async createReport(input) {
    const user = await prisma.user.findUnique({
      where: { id: input.userId },
      select: { id: true, isActive: true },
    });

    if (!user) {
      throw createServiceError("Referenced user was not found.", 404);
    }

    if (!user.isActive) {
      throw createServiceError("User account is inactive.", 403);
    }

    if (input.roadId !== undefined && input.roadId !== null) {
      const road = await prisma.road.findUnique({
        where: { id: input.roadId },
        select: { id: true },
      });
      if (!road) {
        throw createServiceError("Referenced road was not found.", 404);
      }
    }

    if (input.locationId !== undefined && input.locationId !== null) {
      const location = await prisma.location.findUnique({
        where: { id: input.locationId },
        select: { id: true },
      });
      if (!location) {
        throw createServiceError("Referenced location was not found.", 404);
      }
    }

    return prisma.userReport.create({
      data: {
        userId: input.userId,
        reportType: input.reportType,
        roadId: input.roadId ?? null,
        locationId: input.locationId ?? null,
        latitude: input.latitude,
        longitude: input.longitude,
        title: input.title,
        description: input.description,
        reportStatus: "PENDING",
      },
      select: {
        id: true,
        userId: true,
        reportType: true,
        roadId: true,
        locationId: true,
        latitude: true,
        longitude: true,
        title: true,
        description: true,
        reportStatus: true,
        createdAt: true,
        updatedAt: true,
      },
    });
  },
};
