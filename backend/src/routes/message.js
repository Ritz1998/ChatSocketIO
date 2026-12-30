import { Router } from "express";
import { listMessages } from "../controller/message.controller.js";
import { authenticate } from "../middleware/authenticate.js";

export const messageRouter = Router();

// Everything below this line requires a valid session.
messageRouter.use(authenticate);

messageRouter.get("/:peerId", listMessages);
