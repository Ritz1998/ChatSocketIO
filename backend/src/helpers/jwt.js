import jwt from "jsonwebtoken";
import { env, isDev } from "../config/env.js";

export const AUTH_COOKIE = "token";

/** Builds the token payload. Keep it small — it travels on every request. */
export function signToken(user) {
  return jwt.sign(
    { sub: user._id.toString(), username: user.username },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

/** Returns the decoded payload, or null when the token is missing/invalid/expired. */
export function verifyToken(token) {
  if (!token) return null;

  try {
    return jwt.verify(token, env.jwtSecret);
  } catch {
    return null;
  }
}

/** Cookie options shared by the set and clear calls — they must match. */
const cookieOptions = {
  httpOnly: true,
  sameSite: "lax",
  secure: !isDev,
  path: "/",
};

export function setAuthCookie(res, token) {
  // Derive the cookie lifetime from the token itself, so changing
  // JWT_EXPIRES_IN can't leave a cookie that outlives the token it holds.
  const { exp } = jwt.decode(token) ?? {};
  const maxAge = exp ? exp * 1000 - Date.now() : 0;

  res.cookie(AUTH_COOKIE, token, { ...cookieOptions, maxAge });
}

export function clearAuthCookie(res) {
  res.clearCookie(AUTH_COOKIE, cookieOptions);
}
