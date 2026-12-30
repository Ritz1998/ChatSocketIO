import mongoose from "mongoose";

const messageSchema = new mongoose.Schema(
  {
    // The derived pair id (see socket/rooms.js). Denormalised from `from`+`to`
    // so loading a conversation is one indexed equality match instead of an
    // $or over two compound conditions.
    conversationId: {
      type: String,
      required: true,
    },
    from: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    to: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    body: {
      type: String,
      required: [true, "Message cannot be empty."],
      trim: true,
      maxlength: [4000, "Message is too long."],
    },
  },
  { timestamps: true }
);

// Shaped for the only hot query: filter by conversation, newest first, limit.
// Equality field first, sort field second — the reverse would not help.
messageSchema.index({ conversationId: 1, createdAt: -1 });

export const Message = mongoose.model("Message", messageSchema);

/** The only shape of a message that leaves the server. */
export const toPublicMessage = (message) => ({
  id: message._id.toString(),
  conversationId: message.conversationId,
  from: message.from.toString(),
  to: message.to.toString(),
  body: message.body,
  createdAt: message.createdAt.toISOString(),
});
