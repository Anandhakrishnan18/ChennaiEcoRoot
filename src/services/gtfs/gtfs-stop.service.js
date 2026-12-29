import prisma from "../../lib/prisma.js";
import { haversineDistanceMeters } from "../../utils/location.utils.js";

async function getActiveFeedImportId() {
  const active = await prisma.transitFeedImport.findFirst({
    where: { isActive: true, importStatus: "ACTIVE" },
    orderBy: { importedAt: "desc" },
    select: { id: true },
  });
  return active?.id ?? null;
}

export async function searchTransitStops({
  search = "",
  stopId = "",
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
    ...(search ? { stopName: { contains: search } } : {}),
    ...(stopId ? { stopId: { contains: stopId } } : {}),
  };

  const skip = (page - 1) * limit;

  const [items, total] = await Promise.all([
    prisma.transitStop.findMany({
      where,
      orderBy: { stopName: "asc" },
      skip,
      take: limit,
      select: {
        id: true,
        stopId: true,
        stopCode: true,
        stopName: true,
        stopLat: true,
        stopLon: true,
        locationType: true,
      },
    }),
    prisma.transitStop.count({ where }),
  ]);

  return {
    items: items.map((s) => ({
      ...s,
      stopLat: Number(s.stopLat),
      stopLon: Number(s.stopLon),
    })),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}

export async function findNearbyTransitStops({
  lat,
  lng,
  radiusMeters = 1000,
  limit = 20,
} = {}) {
  const feedImportId = await getActiveFeedImportId();
  if (!feedImportId) {
    return [];
  }

  // Bounding-box pre-filter (~1 deg lat = 111 km)
  const latDelta = radiusMeters / 111000;
  const lonDelta = radiusMeters / (111000 * Math.cos((lat * Math.PI) / 180));

  const candidates = await prisma.transitStop.findMany({
    where: {
      feedImportId,
      stopLat: { gte: lat - latDelta, lte: lat + latDelta },
      stopLon: { gte: lng - lonDelta, lte: lng + lonDelta },
    },
    select: {
      id: true,
      stopId: true,
      stopCode: true,
      stopName: true,
      stopLat: true,
      stopLon: true,
      locationType: true,
    },
  });

  return candidates
    .map((stop) => {
      const sLat = Number(stop.stopLat);
      const sLon = Number(stop.stopLon);
      const distanceMeters = Math.round(
        haversineDistanceMeters(lat, lng, sLat, sLon)
      );
      return {
        ...stop,
        stopLat: sLat,
        stopLon: sLon,
        distanceMeters,
      };
    })
    .filter((s) => s.distanceMeters <= radiusMeters)
    .sort((a, b) => a.distanceMeters - b.distanceMeters)
    .slice(0, limit);
}

export async function getTransitStopById(id) {
  const stop = await prisma.transitStop.findUnique({
    where: { id },
    select: {
      id: true,
      feedImportId: true,
      stopId: true,
      stopCode: true,
      stopName: true,
      stopDesc: true,
      stopLat: true,
      stopLon: true,
      locationType: true,
      parentStation: true,
    },
  });

  if (!stop) return null;

  // Distinct routes serving this stop
  const stopTimes = await prisma.transitStopTime.findMany({
    where: { stopDbId: stop.id },
    select: {
      trip: {
        select: {
          route: {
            select: {
              id: true,
              routeId: true,
              routeShortName: true,
              routeLongName: true,
              routeType: true,
              agency: {
                select: { agencyId: true, agencyName: true },
              },
            },
          },
        },
      },
    },
    distinct: ["tripDbId"],
    take: 200,
  });

  const routesMap = new Map();
  for (const st of stopTimes) {
    const r = st.trip?.route;
    if (r && !routesMap.has(r.id)) {
      routesMap.set(r.id, r);
    }
  }

  return {
    ...stop,
    stopLat: Number(stop.stopLat),
    stopLon: Number(stop.stopLon),
    routes: Array.from(routesMap.values()),
  };
}
