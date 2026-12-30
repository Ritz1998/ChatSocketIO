import { createServer } from "node:http";
import { createApp } from "./app.js";
import { env } from "./config/env.js";
import connectDb from "./config/db.js";
import { createSocketServer } from "./socket/index.js";

const app = createApp();
const httpServer = createServer(app);
const io = createSocketServer(httpServer);


// Socket.IO attaches here: pass `httpServer` to `new Server(...)`.

try {
  await connectDb();
  console.log("[database] connected");
} catch (error) {
  console.error("[database] connection failed:", error.message);
  process.exit(1);
}

httpServer.listen(env.port, () => {
  console.log(`[server] listening on http://localhost:${env.port} (${env.nodeEnv})`);
});

const shutdown = (signal) => {
  console.log(`[server] ${signal} received, shutting down`);
  io.close(() => httpServer.close(() => process.exit(0)));
  setTimeout(() => process.exit(1), 10_000).unref();
};

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
