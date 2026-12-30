import { AUTH_COOKIE, verifyToken } from "../helpers/jwt.js";
import { User } from "../models/user.model.js";

const unauthorized = (res) =>
  res.status(401).json({ error: "Not authenticated." });

export async function authenticate(req, res, next) {
  const header = req.headers.authorization;
  const bearer = header?.startsWith("Bearer ") ? header.slice(7) : null;

  // Cookie first — the browser sends it automatically. Bearer covers API
  // clients and the Socket.IO handshake.
  const token = req.cookies?.[AUTH_COOKIE] ?? bearer;

  const payload = verifyToken(token);
  if (!payload) return unauthorized(res);

  // The token is a 7-day snapshot: the account may have been deleted since.
  const user = await User.findById(payload.sub);
  if (!user) return unauthorized(res);

  req.user = user;
  return next();
}
