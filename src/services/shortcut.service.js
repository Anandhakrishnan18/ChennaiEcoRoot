import prisma from "@/lib/prisma";

/**
 * Shortcut service layer.
 * Retrieves shortcut records stored in MySQL without assuming verification.
 */
export const shortcutService = {
  async listShortcuts({
    verificationStatus,
    accessibilityStatus,
    page = 1,
    limit = 20,
  }) {
    const where = {
      ...(verificationStatus ? { verificationStatus } : {}),
      ...(accessibilityStatus ? { accessibilityStatus } : {}),
    };

    const skip = (page - 1) * limit;

    const [items, total] = await Promise.all([
      prisma.shortcut.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
        select: {
          id: true,
          roadId: true,
          title: true,
          description: true,
          verificationStatus: true,
          accessibilityStatus: true,
          verifiedAt: true,
          createdAt: true,
          updatedAt: true,
          road: {
            select: {
              id: true,
              name: true,
              distanceMeters: true,
              roadType: true,
              isOneWay: true,
              isAccessible: true,
            },
          },
        },
      }),
      prisma.shortcut.count({ where }),
    ]);

    return {
      items,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 1,
      },
    };
  },
};
