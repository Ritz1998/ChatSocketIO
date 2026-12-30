import { Server } from "socket.io";
import { env } from "../config/env.js";
import { authenticateSocket } from "./authenticate.js";

/** Every connection belonging to one person: phone, laptop, three tabs. */
export const userRoom = (userId) => `user:${userId}`;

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

    console.log(`[socket] connected @${user.username} (${socket.id})`);

    socket.on("disconnect", (reason) => {
      console.log(`[socket] disconnected @${user.username} (${reason})`);
    });
  });

  return io;
}
