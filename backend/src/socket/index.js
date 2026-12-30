import { Server } from "socket.io";
import { env } from "../config/env.js";
import { authenticateSocket } from "./authenticate.js";
import { registerConversationHandlers } from "./handler/conversation.js";
import { registerMessageHandlers } from "./handler/message.js";
import { userRoom } from "./rooms.js";

export function createSocketServer(httpServer) {
  const io = new Server(httpServer, {
    cors: {
      origin: env.corsOrigins,
      credentials: true,
    },
  });

  // Rejects the handshake outright — no connection, no events.
  io.use(authenticateSocket);

  io.on("connection", (socket) => {
    const user = socket.data.user;

    // Delivering to this room reaches every device the user has open.
    socket.join(userRoom(user.id));

    // One register* function per feature area, so this file stays a table
    // of contents as messages, typing and presence arrive.
    registerConversationHandlers(io, socket);
    registerMessageHandlers(io, socket);

    console.log(`[socket] connected @${user.username} (${socket.id})`);

    socket.on("disconnect", (reason) => {
      console.log(`[socket] disconnected @${user.username} (${reason})`);
    });
  });

  return io;
}
