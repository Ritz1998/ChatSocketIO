import { Router } from "express";
import { getUser, listUsers } from "../controller/user.controller.js";
import { authenticate } from "../middleware/authenticate.js";

export const userRouter = Router();

// Everything below this line requires a valid session.
userRouter.use(authenticate);

userRouter.get("/", listUsers);
userRouter.get("/:id", getUser);
