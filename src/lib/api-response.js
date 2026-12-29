import { NextResponse } from "next/server";

/**
 * Standardized JSON success response helper.
 */
export function apiSuccess(data, status = 200) {
  return NextResponse.json({ success: true, ...data }, { status });
}

/**
 * Standardized JSON error response helper.
 */
export function apiError(message, status = 400, details = undefined) {
  const body = { success: false, error: message };
  if (details !== undefined) {
    body.details = details;
  }
  return NextResponse.json(body, { status });
}

/**
 * Converts Prisma and unexpected server errors into safe HTTP responses
 * without leaking connection strings, credentials, or stack traces.
 */
export function handleApiError(error, fallbackMessage = "An unexpected server error occurred.") {
  const code = error?.code;

  if (code === "P1000" || code === "P1001" || code === "P1002" || code === "P1003") {
    return apiError("Database service is currently unavailable.", 503);
  }

  if (code === "P2002") {
    return apiError("A record with this unique value already exists.", 409);
  }

  if (code === "P2003") {
    return apiError("Referenced record does not exist.", 400);
  }

  if (code === "P2025") {
    return apiError("Requested record was not found.", 404);
  }

  if (error?.statusCode && error?.publicMessage) {
    return apiError(error.publicMessage, error.statusCode);
  }

  console.error("[API Error]", error?.name || "Error", code || "");
  return apiError(fallbackMessage, 500);
}
