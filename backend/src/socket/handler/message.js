import mongoose from "mongoose";
import { Message, toPublicMessage } from "../../models/message.model.js";
import { User } from "../../models/user.model.js";
import { conversationRoom, userRoom } from "../rooms.js";
import { consumeToken, markSent, tooSoon } from "../rateLimit.js";

const MAX_BODY = 4000;
const MIN_INTERVAL_MS = 250;

export function registerMessageHandlers(io, socket) {
  socket.on("message:send", async ({ peerId, body } = {}, ack) => {
    const me = socket.data.user;

    // Counts EVERY emit, including rejected ones — otherwise a flood of
    // invalid payloads bypasses the limiter and still costs lookups.
    if (!consumeToken(socket)) {
      return ack?.({ ok: false, error: "Too many requests." });
    }

    // Spacing between accepted messages. Separate from the bucket so a
    // rejected payload never burns the sender's message quota.
    if (tooSoon(socket, MIN_INTERVAL_MS)) {
      return ack?.({ ok: false, error: "Slow down." });
    }

    // Validation in cost order — the database round trip comes last.
    if (typeof body !== "string" || !body.trim()) {
      return ack?.({ ok: false, error: "Message cannot be empty." });
    }

    if (body.length > MAX_BODY) {
      return ack?.({ ok: false, error: "Message is too long." });
    }

    if (
      typeof peerId !== "string" ||
      !mongoose.isValidObjectId(peerId) ||
      peerId === me.id
    ) {
      return ack?.({ ok: false, error: "Invalid recipient." });
    }

    const peer = await User.findById(peerId).select("_id");
    if (!peer) {
      return ack?.({ ok: false, error: "User not found." });
    }

    // Re-derived every time. A previous conversation:join is a convenience,
    // never a credential — a client can emit this without ever joining.
    const room = conversationRoom(me.id, peerId);

    // Save first, broadcast second: a failed write must not leave a message
    // on everyone's screen that does not exist.
    const message = await Message.create({
      conversationId: room,
      from: me.id,
      to: peerId,
      body: body.trim(),
    });

    markSent(socket);

    const payload = toPublicMessage(message);

    // Whoever has this chat open, on any device — including the sender's
    // other tabs, which is why it is io.to and not socket.to.
    io.to(room).emit("message:new", payload);

    // The peer's other tabs, the ones showing the chat list rather than this
    // conversation. Separate event name so a client in both rooms can ignore
    // the one it does not need.
    io.to(userRoom(peerId)).emit("message:inbox", payload);

    return ack?.({ ok: true, message: payload });
  });
}
