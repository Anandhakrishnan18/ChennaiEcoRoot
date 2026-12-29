import prisma from "../../lib/prisma.js";

export const VALID_INCIDENT_TYPES = [
  "ACCIDENT",
  "ROAD_CONSTRUCTION",
  "WATERLOGGING",
  "FLOODING",
  "VEHICLE_BREAKDOWN",
  "PUBLIC_EVENT",
  "ROAD_BLOCK",
  "OTHER",
];

export async function createTrafficIncident(input) {
  return prisma.trafficIncident.create({
    data: {
      roadId: input.roadId ?? null,
      incidentType: VALID_INCIDENT_TYPES.includes(input.incidentType)
        ? input.incidentType
        : "OTHER",
      severity: input.severity || "MODERATE",
      title: input.title,
      description: input.description ?? null,
      latitude: input.latitude,
      longitude: input.longitude,
      source: input.source || "USER_REPORT",
      verificationStatus: input.verificationStatus || "PENDING",
      isActive: true,
      reportedAt: input.reportedAt ? new Date(input.reportedAt) : new Date(),
      expectedResolutionAt: input.expectedResolutionAt
        ? new Date(input.expectedResolutionAt)
        : null,
    },
  });
}

export async function updateTrafficIncident(id, data) {
  return prisma.trafficIncident.update({
    where: { id },
    data,
  });
}

export async function resolveTrafficIncident(id) {
  return prisma.trafficIncident.update({
    where: { id },
    data: {
      isActive: false,
      actualResolutionAt: new Date(),
    },
  });
}

export async function expireTrafficIncidents(now = new Date()) {
  const res = await prisma.trafficIncident.updateMany({
    where: {
      isActive: true,
      expectedResolutionAt: { lt: now },
    },
    data: {
      isActive: false,
      actualResolutionAt: now,
    },
  });
  return { expiredCount: res.count };
}

export async function getActiveTrafficIncidents({
  incidentType,
  severity,
  verifiedOnly = false,
  limit = 50,
} = {}) {
  await expireTrafficIncidents();

  return prisma.trafficIncident.findMany({
    where: {
      isActive: true,
      ...(incidentType ? { incidentType } : {}),
      ...(severity ? { severity } : {}),
      ...(verifiedOnly ? { verificationStatus: "VERIFIED" } : {}),
    },
    orderBy: { reportedAt: "desc" },
    take: limit,
    include: {
      road: {
        select: { id: true, name: true },
      },
    },
  });
}
