import crypto from "node:crypto";
import { z } from "zod";
import prisma from "@/lib/prisma";
import { apiSuccess, apiError, handleApiError } from "@/lib/api-response";
import {
  communityReportCreateSchema,
  communityCategoryEnum,
  communitySeverityEnum,
  paginationSchema,
} from "@/lib/validators";
import { matchReportToRoad } from "@/services/community/road-report-matching.service";
import { computeExpirationDate } from "@/services/community/report-expiration.service";
import { saveCommunityReportPhoto } from "@/services/community/photo-storage.service";

export const dynamic = "force-dynamic";

// Simple sliding-window rate limiter per client IP (10 submissions / 5 min)
const rateLimitMap = new Map();
const RATE_WINDOW_MS = 5 * 60 * 1000;
const RATE_MAX_SUBMISSIONS = 10;

function checkRateLimit(clientKey) {
  const now = Date.now();
  const timestamps = (rateLimitMap.get(clientKey) || []).filter(
    (t) => now - t < RATE_WINDOW_MS
  );
  if (timestamps.length >= RATE_MAX_SUBMISSIONS) {
    return false;
  }
  timestamps.push(now);
  rateLimitMap.set(clientKey, timestamps);
  return true;
}

const listQuerySchema = paginationSchema.extend({
  category: communityCategoryEnum.optional(),
  severity: communitySeverityEnum.optional(),
  verificationStatus: z
    .enum(["PENDING", "VERIFIED", "REJECTED", "EXPIRED"])
    .optional(),
  maxAgeHours: z.coerce.number().int().min(1).max(8760).optional(),
  minLat: z.coerce.number().min(-90).max(90).optional(),
  maxLat: z.coerce.number().min(-90).max(90).optional(),
  minLng: z.coerce.number().min(-180).max(180).optional(),
  maxLng: z.coerce.number().min(-180).max(180).optional(),
});

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const parsed = listQuerySchema.safeParse({
      category: searchParams.get("category") ?? undefined,
      severity: searchParams.get("severity") ?? undefined,
      verificationStatus: searchParams.get("verificationStatus") ?? undefined,
      maxAgeHours: searchParams.get("maxAgeHours") ?? undefined,
      minLat: searchParams.get("minLat") ?? undefined,
      maxLat: searchParams.get("maxLat") ?? undefined,
      minLng: searchParams.get("minLng") ?? undefined,
      maxLng: searchParams.get("maxLng") ?? undefined,
      page: searchParams.get("page") ?? undefined,
      limit: searchParams.get("limit") ?? undefined,
    });

    if (!parsed.success) {
      return apiError(
        "Invalid community report query parameters.",
        400,
        parsed.error.flatten().fieldErrors
      );
    }

    const q = parsed.data;
    const where = {
      ...(q.category ? { category: q.category } : {}),
      ...(q.severity ? { severity: q.severity } : {}),
      ...(q.verificationStatus
        ? { verificationStatus: q.verificationStatus }
        : {}),
      ...(q.maxAgeHours
        ? {
            createdAt: {
              gte: new Date(Date.now() - q.maxAgeHours * 3_600_000),
            },
          }
        : {}),
      ...(q.minLat !== undefined && q.maxLat !== undefined
        ? { latitude: { gte: q.minLat, lte: q.maxLat } }
        : {}),
      ...(q.minLng !== undefined && q.maxLng !== undefined
        ? { longitude: { gte: q.minLng, lte: q.maxLng } }
        : {}),
    };

    const skip = (q.page - 1) * q.limit;

    const [items, total] = await Promise.all([
      prisma.communityRoadReport.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take: q.limit,
        select: {
          id: true,
          reportNumber: true,
          category: true,
          title: true,
          description: true,
          latitude: true,
          longitude: true,
          roadId: true,
          roadName: true,
          matchConfidence: true,
          severity: true,
          verificationStatus: true,
          reportStatus: true,
          photoUrl: true,
          source: true,
          trustScore: true,
          confirmationCount: true,
          lastConfirmedAt: true,
          expiresAt: true,
          resolvedAt: true,
          createdAt: true,
        },
      }),
      prisma.communityRoadReport.count({ where }),
    ]);

    return apiSuccess({
      items: items.map((r) => ({
        ...r,
        latitude: Number(r.latitude),
        longitude: Number(r.longitude),
      })),
      pagination: {
        page: q.page,
        limit: q.limit,
        total,
        totalPages: Math.ceil(total / q.limit) || 1,
      },
    });
  } catch (error) {
    return handleApiError(error, "Failed to retrieve community reports.");
  }
}

export async function POST(request) {
  try {
    const clientIp =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      "local-client";
    if (!checkRateLimit(clientIp)) {
      return apiError(
        "Rate limit exceeded. Please wait before submitting another report.",
        429
      );
    }

    const contentType = request.headers.get("content-type") || "";
    let rawBody = {};
    let photoFile = null;

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      rawBody = {
        userId: formData.get("userId") || null,
        category: formData.get("category"),
        severity: formData.get("severity") || "MODERATE",
        title: formData.get("title"),
        description: formData.get("description"),
        latitude: formData.get("latitude"),
        longitude: formData.get("longitude"),
      };
      const file = formData.get("photo");
      if (file && typeof file === "object" && "arrayBuffer" in file && file.size > 0) {
        photoFile = file;
      }
    } else {
      try {
        rawBody = await request.json();
      } catch {
        return apiError("Invalid JSON request body.", 400);
      }
    }

    const parsed = communityReportCreateSchema.safeParse(rawBody);
    if (!parsed.success) {
      return apiError(
        "Invalid community report payload.",
        400,
        parsed.error.flatten().fieldErrors
      );
    }

    let savedPhoto = null;
    if (photoFile) {
      try {
        const buffer = Buffer.from(await photoFile.arrayBuffer());
        savedPhoto = await saveCommunityReportPhoto({
          buffer,
          mimeType: photoFile.type,
        });
      } catch (photoErr) {
        return apiError(photoErr.message || "Invalid photo upload.", 400);
      }
    }

    const match = await matchReportToRoad(
      parsed.data.latitude,
      parsed.data.longitude
    );

    const now = new Date();
    const expiresAt = computeExpirationDate(parsed.data.category, now);
    const reportNumber = `CER-${now.getFullYear()}-${crypto
      .randomBytes(4)
      .toString("hex")
      .toUpperCase()}`;

    const created = await prisma.communityRoadReport.create({
      data: {
        reportNumber,
        userId: parsed.data.userId ?? null,
        category: parsed.data.category,
        title: parsed.data.title,
        description: parsed.data.description,
        latitude: Number(parsed.data.latitude.toFixed(7)),
        longitude: Number(parsed.data.longitude.toFixed(7)),
        roadId: match.roadId,
        roadName: match.roadName,
        matchConfidence: match.matchConfidence,
        severity: parsed.data.severity,
        verificationStatus: "PENDING",
        reportStatus: "OPEN",
        photoUrl: savedPhoto?.photoUrl || null,
        source: "COMMUNITY",
        trustScore: savedPhoto ? 35 : 25,
        expiresAt,
        ...(savedPhoto
          ? {
              photos: {
                create: {
                  storageKey: savedPhoto.storageKey,
                  photoUrl: savedPhoto.photoUrl,
                  mimeType: savedPhoto.mimeType,
                  sizeBytes: savedPhoto.sizeBytes,
                },
              },
            }
          : {}),
      },
      select: {
        id: true,
        reportNumber: true,
        category: true,
        title: true,
        description: true,
        latitude: true,
        longitude: true,
        roadId: true,
        roadName: true,
        matchConfidence: true,
        severity: true,
        verificationStatus: true,
        reportStatus: true,
        photoUrl: true,
        source: true,
        trustScore: true,
        expiresAt: true,
        createdAt: true,
      },
    });

    return apiSuccess(
      {
        report: {
          ...created,
          latitude: Number(created.latitude),
          longitude: Number(created.longitude),
        },
        roadMatch: match,
      },
      201
    );
  } catch (error) {
    return handleApiError(error, "Failed to submit community road report.");
  }
}
