import prisma from "@/lib/prisma";

/**
 * Location service layer.
 * Encapsulates MySQL queries for Chennai locations using Prisma.
 */
export const locationService = {
  async listLocations({ search, area, locationType, page = 1, limit = 20 }) {
    const where = {
      isActive: true,
      ...(search
        ? {
            OR: [
              { name: { contains: search } },
              { area: { contains: search } },
            ],
          }
        : {}),
      ...(area ? { area: { contains: area } } : {}),
      ...(locationType ? { locationType } : {}),
    };

    const skip = (page - 1) * limit;

    const [items, total] = await Promise.all([
      prisma.location.findMany({
        where,
        orderBy: { name: "asc" },
        skip,
        take: limit,
        select: {
          id: true,
          name: true,
          description: true,
          latitude: true,
          longitude: true,
          address: true,
          area: true,
          city: true,
          postalCode: true,
          locationType: true,
          isActive: true,
          createdAt: true,
          updatedAt: true,
        },
      }),
      prisma.location.count({ where }),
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

  async getLocationById(id) {
    return prisma.location.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        description: true,
        latitude: true,
        longitude: true,
        address: true,
        area: true,
        city: true,
        postalCode: true,
        locationType: true,
        isActive: true,
        createdAt: true,
        updatedAt: true,
      },
    });
  },

  /**
   * Checks for an existing active location with matching name and nearby
   * coordinates before creating a new Location record.
   */
  async findOrCreateLocation(input) {
    const tolerance = 0.001;
    const existing = await prisma.location.findFirst({
      where: {
        isActive: true,
        name: input.name,
        latitude: {
          gte: input.latitude - tolerance,
          lte: input.latitude + tolerance,
        },
        longitude: {
          gte: input.longitude - tolerance,
          lte: input.longitude + tolerance,
        },
      },
      select: {
        id: true,
        name: true,
        latitude: true,
        longitude: true,
        address: true,
        area: true,
        city: true,
        postalCode: true,
        locationType: true,
      },
    });

    if (existing) {
      return { location: existing, created: false };
    }

    const created = await prisma.location.create({
      data: {
        name: input.name,
        description: input.description ?? null,
        latitude: input.latitude,
        longitude: input.longitude,
        address: input.address || input.name,
        area: input.area || "Chennai",
        city: input.city || "Chennai",
        postalCode: input.postalCode ?? null,
        locationType: input.locationType || "USER_PLACE",
        isActive: true,
      },
      select: {
        id: true,
        name: true,
        latitude: true,
        longitude: true,
        address: true,
        area: true,
        city: true,
        postalCode: true,
        locationType: true,
      },
    });

    return { location: created, created: true };
  },
};
