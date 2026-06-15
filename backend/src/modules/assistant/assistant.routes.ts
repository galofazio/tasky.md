import { Router } from "express";
import { asyncHandler } from "../../shared/http/asyncHandler.js";
import { createAssistantReply, getAssistantChat, listAssistantChats } from "./assistant.controller.js";

export const assistantRouter = Router();

assistantRouter.post("/chat", asyncHandler(createAssistantReply));
assistantRouter.get("/chats", asyncHandler(listAssistantChats));
assistantRouter.get("/chats/:chatId", asyncHandler(getAssistantChat));
