const toList = (value) =>
  (value ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

const required = (name) => {
  const value = process.env[name];
  if (!value) {
    console.error(
      `[config] Missing ${name}. Add it to backend/.env and start with "npm run dev".`
    );
    process.exit(1);
  }
  return value;
};

export const env = {
  nodeEnv: process.env.NODE_ENV ?? "development",
  port: Number(process.env.PORT ?? 4000),
  mongoUri: required("MONGODB_URI"),
  jwtSecret: required("JWT_SECRET"),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? "7d",
  corsOrigins: toList(process.env.CORS_ORIGIN).length
    ? toList(process.env.CORS_ORIGIN)
    : ["http://localhost:3000"],
};

export const isDev = env.nodeEnv !== "production";
