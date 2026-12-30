import mongoose from "mongoose";
import { Message, toPublicMessage } from "../models/message.model.js";
import { conversationRoom } from "../socket/rooms.js";

const DEFAULT_LIMIT = 30;
const MAX_LIMIT = 100;

/**
 * GET /api/messages/:peerId?before=<iso>&limit=30
 *
 * History is a paginated request/response, so it belongs on HTTP — caching,
 * retries and status codes come for free, and the chat still loads when the
 * socket is down. The socket is for push only.
 */
export async function listMessages(req, res) {
  const { peerId } = req.params;

  if (!mongoose.isValidObjectId(peerId)) {
    return res.status(400).json({ error: "Invalid user id." });
  }

  const limit = Math.min(
    Number(req.query.limit) || DEFAULT_LIMIT,
    MAX_LIMIT
  );

  // Derived from the authenticated user, never from the client — the caller
  // can only ever read conversations they are part of.
  const filter = {
    conversationId: conversationRoom(req.user._id.toString(), peerId),
  };

  // Keyset pagination: "older than this timestamp" rather than skip/offset,
  // which re-scans everything it skips and shifts when new rows arrive.
  if (req.query.before) {
    const before = new Date(req.query.before);
    if (Number.isNaN(before.getTime())) {
      return res.status(400).json({ error: "Invalid `before` timestamp." });
    }
    filter.createdAt = { $lt: before };
  }

  // Newest first so the compound index and the limit do the work; one extra
  // row tells us whether another page exists without a second count query.
  const rows = await Message.find(filter)
    .sort({ createdAt: -1 })
    .limit(limit + 1);

  const hasMore = rows.length > limit;
  const page = hasMore ? rows.slice(0, limit) : rows;

  return res.status(200).json({
    // Flipped back to chronological order for rendering.
    messages: page.reverse().map(toPublicMessage),
    hasMore,
  });
}
