import mongoose from "mongoose";
import { env } from "./env.js";

export default async function connectDb() {
  await mongoose.connect(env.mongoUri);

  mongoose.connection.on("error", (error) => {
    console.error("[database] connection error:", error.message);
  });

  mongoose.connection.on("disconnected", () => {
    console.warn("[database] disconnected");
  });

  return mongoose.connection;
}
