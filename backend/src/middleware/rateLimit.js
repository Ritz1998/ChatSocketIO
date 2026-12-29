import { rateLimit } from "express-rate-limit";

const handler = (req, res) =>
  res.status(429).json({
    error: "Too many attempts. Please wait a few minutes and try again.",
  });

/**
 * Password guessing. Successful sign-ins are not counted, so a legitimate
 * user working normally never hits the limit.
 */
export const signinLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  handler,
});

/** Bulk account creation. */
export const signupLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  handler,
});
