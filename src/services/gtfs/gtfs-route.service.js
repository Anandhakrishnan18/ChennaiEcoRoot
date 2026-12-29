import prisma from "../../lib/prisma.js";

async function getActiveFeedImportId() {
  const active = await prisma.transitFeedImport.findFirst({
    where: { isActive: true, importStatus: "ACTIVE" },
    orderBy: { importedAt: "desc" },
    select: { id: true },
  });
  return active?.id ?? null;
}

export async function getTransitRoutes({
  shortName = "",
  longName = "",
  agencyId = "",
  routeType,
  page = 1,
  limit = 20,
} = {}) {
  const feedImportId = await getActiveFeedImportId();
  if (!feedImportId) {
    return {
      items: [],
      pagination: { page, limit, total: 0, totalPages: 1 },
    };
  }

  const where = {
    feedImportId,
    ...(shortName ? { routeShortName: { contains: shortName } } : {}),
    ...(longName ? { routeLongName: { contains: longName } } : {}),
    ...(agencyId ? { agencyId } : {}),
    ...(routeType !== undefined && routeType !== null ? { routeType } : {}),
  };

  const skip = (page - 1) * limit;

  const [items, total] = await Promise.all([
    prisma.transitRoute.findMany({
      where,
      orderBy: [{ routeType: "asc" }, { routeShortName: "asc" }],
      skip,
      take: limit,
      select: {
        id: true,
        routeId: true,
        agencyId: true,
        routeShortName: true,
        routeLongName: true,
        routeType: true,
        routeColor: true,
        agency: {
          select: { agencyId: true, agencyName: true },
        },
        trips: {
          take: 1,
          where: { shapeDbId: { not: null } },
          select: {
            shapeDbId: true,
            shape: {
              select: {
                points: {
                  orderBy: { shapePtSequence: "asc" },
                  select: { shapePtLat: true, shapePtLon: true },
                },
              },
            },
          },
        },
      },
    }),
    prisma.transitRoute.count({ where }),
  ]);

  return {
    items: items.map((r) => {
      const pts = r.trips?.[0]?.shape?.points || [];
      return {
        id: r.id,
        routeId: r.routeId,
        agencyId: r.agencyId,
        agencyName: r.agency?.agencyName || r.agencyId || "Unknown",
        routeShortName: r.routeShortName,
        routeLongName: r.routeLongName,
        routeType: r.routeType,
        routeColor: r.routeColor,
        shapeCoordinates: pts.map((p) => [
          Number(p.shapePtLat),
          Number(p.shapePtLon),
        ]),
      };
    }),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}
