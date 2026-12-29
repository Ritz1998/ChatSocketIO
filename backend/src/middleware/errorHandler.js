import { isDev } from "../config/env.js";

export function notFound(req, res) {
  res.status(404).json({ error: "Not found", path: req.originalUrl });
}

// Express 5 forwards rejected async handlers here automatically.
export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  const status = err.status ?? err.statusCode ?? 500;
  console.error(`[error] ${req.method} ${req.originalUrl}`, err);

  // Internal failures must not describe themselves to the client in production:
  // driver and library messages leak schema, paths and query details.
  const message =
    status >= 500 && !isDev
      ? "Internal server error"
      : err.message ?? "Internal server error";

  res.status(status).json({
    error: message,
    ...(isDev ? { stack: err.stack } : {}),
  });
}
