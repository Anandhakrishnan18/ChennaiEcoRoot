import prisma from "../../lib/prisma.js";

/**
 * Pure closure evaluation helper (used by both DB queries and unit tests).
 */
export function isClosureCurrentlyActive(closure, now = new Date()) {
  if (!closure) return false;
  if (closure.verificationStatus !== "VERIFIED") return false;
  if (closure.closureStatus !== "ACTIVE" && closure.closureStatus !== "SCHEDULED") {
    return false;
  }
  const startsAt = new Date(closure.startsAt);
  if (startsAt > now) return false;
  if (closure.endsAt && new Date(closure.endsAt) < now) return false;
  if (closure.actualEndAt && new Date(closure.actualEndAt) <= now) return false;
  return true;
}

export async function createRoadClosure(input) {
  return prisma.roadClosure.create({
    data: {
      roadId: input.roadId,
      closureReason: input.closureReason,
      description: input.description ?? null,
      direction: input.direction || "BOTH",
      severity: input.severity || "HIGH",
      startsAt: new Date(input.startsAt),
      endsAt: input.endsAt ? new Date(input.endsAt) : null,
      closureStatus:
        new Date(input.startsAt) > new Date() ? "SCHEDULED" : "ACTIVE",
      verificationStatus: input.verificationStatus || "PENDING",
      source: input.source || "OFFICIAL",
      verifiedAt:
        input.verificationStatus === "VERIFIED" ? new Date() : null,
    },
  });
}

export async function updateRoadClosure(id, data) {
  return prisma.roadClosure.update({
    where: { id },
    data,
  });
}

export async function deactivateRoadClosure(id) {
  return prisma.roadClosure.update({
    where: { id },
    data: {
      closureStatus: "LIFTED",
      actualEndAt: new Date(),
    },
  });
}

export async function expireRoadClosures(now = new Date()) {
  await prisma.roadClosure.updateMany({
    where: {
      closureStatus: "SCHEDULED",
      startsAt: { lte: now },
      OR: [{ endsAt: null }, { endsAt: { gte: now } }],
    },
    data: { closureStatus: "ACTIVE" },
  });

  const expired = await prisma.roadClosure.updateMany({
    where: {
      closureStatus: { in: ["ACTIVE", "SCHEDULED"] },
      endsAt: { lt: now },
    },
    data: { closureStatus: "LIFTED", actualEndAt: now },
  });

  return { expiredCount: expired.count };
}

export async function getActiveRoadClosures({
  now = new Date(),
  includeScheduled = false,
  verifiedOnly = true,
} = {}) {
  await expireRoadClosures(now);

  return prisma.roadClosure.findMany({
    where: {
      ...(verifiedOnly ? { verificationStatus: "VERIFIED" } : {}),
      closureStatus: includeScheduled
        ? { in: ["ACTIVE", "SCHEDULED"] }
        : "ACTIVE",
      startsAt: includeScheduled ? undefined : { lte: now },
      OR: [{ endsAt: null }, { endsAt: { gte: now } }],
    },
    orderBy: { startsAt: "desc" },
    include: {
      road: {
        select: { id: true, name: true, roadType: true },
      },
    },
  });
}

export async function isRoadClosed(roadId, direction = "BOTH", now = new Date()) {
  const closures = await prisma.roadClosure.findMany({
    where: {
      roadId,
      verificationStatus: "VERIFIED",
      closureStatus: "ACTIVE",
      startsAt: { lte: now },
      OR: [{ endsAt: null }, { endsAt: { gte: now } }],
    },
  });

  const reqDir = String(direction || "BOTH").toUpperCase();
  return closures.some((c) => {
    const cDir = String(c.direction || "BOTH").toUpperCase();
    return cDir === "BOTH" || reqDir === "BOTH" || cDir === reqDir;
  });
}

export async function getRoadClosureStatus(roadId) {
  const active = await getActiveRoadClosures({ verifiedOnly: true });
  return active.filter((c) => c.roadId === roadId);
}
