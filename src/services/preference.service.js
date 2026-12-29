import prisma from "@/lib/prisma";

function createServiceError(publicMessage, statusCode) {
  const err = new Error(publicMessage);
  err.publicMessage = publicMessage;
  err.statusCode = statusCode;
  return err;
}

/**
 * User preference service layer.
 * Reads and updates UserPreference records for an existing user.
 */
export const preferenceService = {
  async getByUserId(userId) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true },
    });

    if (!user) {
      throw createServiceError("User was not found.", 404);
    }

    return prisma.userPreference.findUnique({
      where: { userId },
      select: {
        id: true,
        userId: true,
        preferredTransportMode: true,
        preferredRoutePriority: true,
        avoidTolls: true,
        avoidRestrictedRoads: true,
        createdAt: true,
        updatedAt: true,
      },
    });
  },

  async upsertByUserId({
    userId,
    preferredTransportMode,
    preferredRoutePriority,
    avoidTolls,
    avoidRestrictedRoads,
  }) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true },
    });

    if (!user) {
      throw createServiceError("User was not found.", 404);
    }

    const updateData = {};
    if (preferredTransportMode !== undefined) {
      updateData.preferredTransportMode = preferredTransportMode;
    }
    if (preferredRoutePriority !== undefined) {
      updateData.preferredRoutePriority = preferredRoutePriority;
    }
    if (avoidTolls !== undefined) {
      updateData.avoidTolls = avoidTolls;
    }
    if (avoidRestrictedRoads !== undefined) {
      updateData.avoidRestrictedRoads = avoidRestrictedRoads;
    }

    return prisma.userPreference.upsert({
      where: { userId },
      update: updateData,
      create: {
        userId,
        preferredTransportMode: preferredTransportMode ?? "MULTIMODAL",
        preferredRoutePriority: preferredRoutePriority ?? "FASTEST",
        avoidTolls: avoidTolls ?? false,
        avoidRestrictedRoads: avoidRestrictedRoads ?? true,
      },
      select: {
        id: true,
        userId: true,
        preferredTransportMode: true,
        preferredRoutePriority: true,
        avoidTolls: true,
        avoidRestrictedRoads: true,
        createdAt: true,
        updatedAt: true,
      },
    });
  },
};
