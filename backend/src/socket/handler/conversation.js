import mongoose from "mongoose";
import { User } from "../../models/user.model.js";
import { conversationRoom } from "../rooms.js";

export function registerConversationHandlers(io, socket) {
  socket.on("conversation:join", async ({ peerId } = {}, ack) => {
    const me = socket.data.user;

    // --- 3c. Validation -----------------------------------------------
    // The client never names the room. It names the person it wants to
    // talk to, and the room is derived from that plus the authenticated
    // user — so the caller is always a member by construction.

    // Event payloads are user input: peerId can be an object, a number or
    // a $ne probe, exactly like a request body.
    if (typeof peerId !== "string" || !mongoose.isValidObjectId(peerId)) {
      return ack?.({ ok: false, error: "Invalid user id." });
    }

    if (peerId === me.id) {
      return ack?.({ ok: false, error: "Cannot open a chat with yourself." });
    }

    // Existence only — no need to pull the whole document over the wire.
    const peer = await User.findById(peerId).select("_id");
    if (!peer) {
      return ack?.({ ok: false, error: "User not found." });
    }

    // --- 3d. Leave the previous conversation --------------------------
    // Without this, switching from Ada's chat to Grace's keeps delivering
    // Ada's typing and message events to this socket forever.
    const previous = socket.data.conversationRoom;
    if (previous) socket.leave(previous);

    const room = conversationRoom(me.id, peerId);
    socket.join(room);
    socket.data.conversationRoom = room;

    console.log(`[socket] @${me.username} joined ${room}`);

    // ack may be undefined if the client emitted without a callback.
    return ack?.({ ok: true, room });
  });
}
