import { Router } from "express";
import { signin, signup } from "../controller/auth.controller.js";
import { signinLimiter, signupLimiter } from "../middleware/rateLimit.js";

export const authRouter = Router();

authRouter.post("/signup", signupLimiter, signup);
authRouter.post("/signin", signinLimiter, signin);
