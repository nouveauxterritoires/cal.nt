import { timingSafeEqual } from "node:crypto";
import process from "node:process";

function safeEqual(received: string, expected: string): boolean {
  const receivedBuffer = Buffer.from(received);
  const expectedBuffer = Buffer.from(expected);
  return receivedBuffer.length === expectedBuffer.length && timingSafeEqual(receivedBuffer, expectedBuffer);
}

/**
 * Authenticates a cron request with either `CRON_API_KEY` (raw value) or `Bearer <CRON_SECRET>`.
 *
 * Fails closed: a secret that is unset or empty never matches. Comparing against
 * `Bearer ${process.env.CRON_SECRET}` directly would accept "Bearer undefined" when it is not configured.
 */
export function isCronRequestAuthorized(credential: string | null | undefined): boolean {
  if (!credential) return false;

  const { CRON_API_KEY, CRON_SECRET } = process.env;
  if (CRON_API_KEY && safeEqual(credential, CRON_API_KEY)) return true;
  if (CRON_SECRET && safeEqual(credential, `Bearer ${CRON_SECRET}`)) return true;
  return false;
}
