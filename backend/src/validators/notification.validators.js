import { z } from "zod";

export const listNotificationsQuery = z.object({
  before: z.coerce.date({ error: "Invalid date" }).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

// FCM web tokens are long base64url-like strings.
export const deviceTokenSchema = z
  .object({ token: z.string().trim().min(20, "Invalid token").max(512, "Invalid token").regex(/^[A-Za-z0-9_:\-.]+$/, "Invalid token") })
  .strict();
