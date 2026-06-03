/**
 * Centralised API & auth configuration.
 * Update API_BASE_URL to match your backend deployment URL.
 */
export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3000';

/** Name of the cookie that holds the JWT access token */
export const TOKEN_COOKIE = 'support_admin_token';
