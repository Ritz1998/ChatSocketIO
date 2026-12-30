/**
 * Socket-level rate limiting. express-rate-limit never sees socket traffic:
 * one connection can emit thousands of events per second over a single
 * handshake, so HTTP limits are irrelevant here.
 *
 * Two separate limits, because they defend against different things:
 *
 *   consumeToken  — every emit, valid or not. Stops a flood of rejected
 *                   payloads from costing database round trips.
 *   tooSoon       — successful sends only. Spacing for real messages.
 */

const BUCKET_SIZE = 20; // burst allowance
const REFILL_PER_SECOND = 5;

/**
 * Token bucket: refills continuously, so a normal user who pauses between
 * messages always has tokens, while a loop drains it in well under a second.
 */
export function consumeToken(socket) {
  const now = Date.now();
  const last = socket.data.bucketAt ?? now;
  const refill = ((now - last) / 1000) * REFILL_PER_SECOND;

  const tokens = Math.min(BUCKET_SIZE, (socket.data.tokens ?? BUCKET_SIZE) + refill);

  socket.data.bucketAt = now;

  if (tokens < 1) {
    socket.data.tokens = tokens;
    return false;
  }

  socket.data.tokens = tokens - 1;
  return true;
}

/** Minimum spacing between messages that were actually accepted. */
export function tooSoon(socket, minIntervalMs) {
  return Date.now() - (socket.data.lastMessageAt ?? 0) < minIntervalMs;
}

export function markSent(socket) {
  socket.data.lastMessageAt = Date.now();
}
