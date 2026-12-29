import { z } from "zod";
import { ALL_STAGES, LINEAR_STAGES } from "./config";

export const referenceParamSchema = z
  .string()
  .trim()
  .min(3, "Order reference is required.")
  .max(40, "Order reference is too long.")
  .regex(/^[A-Za-z0-9-]+$/, "Order reference can only contain letters, numbers, and hyphens.");

export const ordersQuerySchema = z.object({
  stage: z.enum(ALL_STAGES).optional(),
  health: z
    .enum(["LATE", "AT_RISK", "LATE_OR_AT_RISK", "ON_TRACK", "ON_HOLD", "DELIVERED"])
    .optional(),
  view: z.enum(["all", "top10"]).optional().default("all"),
  q: z.string().trim().max(80).optional(),
});

export const transitionRequestSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("ADVANCE"),
    actorName: z.string().trim().min(1, "Please enter your name.").max(80, "Name is too long."),
    targetStage: z.enum(LINEAR_STAGES).optional(),
  }),
  z.object({
    action: z.literal("HOLD"),
    actorName: z.string().trim().min(1, "Please enter your name.").max(80, "Name is too long."),
    reason: z.string().trim().max(300, "Hold reason must be 300 characters or fewer.").optional(),
  }),
  z.object({
    action: z.literal("RESUME"),
    actorName: z.string().trim().min(1, "Please enter your name.").max(80, "Name is too long."),
  }),
]);

export const customerLookupSchema = z.object({
  reference: referenceParamSchema,
  email: z
    .string()
    .trim()
    .min(3, "Email address is required.")
    .max(160, "Email address is too long.")
    .email("Enter a valid email address."),
});
