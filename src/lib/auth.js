/**
 * Auth.js configuration placeholder and reviewer/admin authorization helper.
 */
export const authConfig = {
  secret: process.env.AUTH_SECRET,
};

/**
 * Verifies reviewer/admin authorization for report verification and lifecycle updates.
 * Checks x-reviewer-token against server-side REVIEWER_API_TOKEN.
 */
export function authorizeReviewer(request) {
  const configuredToken = String(process.env.REVIEWER_API_TOKEN || "").trim();
  if (!configuredToken) {
    return {
      authorized: false,
      reviewerId: null,
      reason: "Reviewer authorization token is not configured on the server.",
    };
  }

  const providedToken = request?.headers?.get("x-reviewer-token") || "";
  if (!providedToken || providedToken !== configuredToken) {
    return {
      authorized: false,
      reviewerId: null,
      reason: "Unauthorized: valid reviewer credentials are required.",
    };
  }

  const reviewerId =
    request?.headers?.get("x-reviewer-id")?.trim() || "reviewer-admin";

  return {
    authorized: true,
    reviewerId,
  };
}
