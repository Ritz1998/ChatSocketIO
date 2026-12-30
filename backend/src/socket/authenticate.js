import { parse } from "cookie";
import { AUTH_COOKIE, verifyToken } from "../helpers/jwt.js";
import { User } from "../models/user.model.js";

/**
 * Connection-level auth. Runs during the handshake, before the socket exists
 * as far as the client is concerned — a rejected connection can never emit.
 *
 * The HTTP equivalent is middleware/authenticate.js; same token, same rules.
 */
export async function authenticateSocket(socket, next) {
  // The browser attaches the httpOnly cookie automatically when the client
  // sets withCredentials. handshake.auth covers non-browser clients.
  const cookies = parse(socket.handshake.headers.cookie ?? "");
  const token = cookies[AUTH_COOKIE] ?? socket.handshake.auth?.token;

  const payload = verifyToken(token);
  if (!payload) return next(new Error("Unauthorized"));

  const user = await User.findById(payload.sub);
  if (!user) return next(new Error("Unauthorized"));

  // A plain object, not the Mongoose document: this lives for the whole
  // connection, and documents carry change tracking we do not want to retain.
  socket.data.user = {
    id: user._id.toString(),
    name: user.name,
    username: user.username,
  };

  return next();
}
