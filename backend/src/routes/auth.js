import { Router } from "express";
import { me, signin, signout, signup } from "../controller/auth.controller.js";
import { authenticate } from "../middleware/authenticate.js";
import { signinLimiter, signupLimiter } from "../middleware/rateLimit.js";

export const authRouter = Router();

authRouter.post("/signup", signupLimiter, signup);
authRouter.post("/signin", signinLimiter, signin);
authRouter.post("/signout", signout);
authRouter.get("/me", authenticate, me);
