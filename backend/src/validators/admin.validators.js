import { z } from "zod";

export const listProvidersQuery = z.object({
  status: z.enum(["NOT_SUBMITTED", "PENDING", "APPROVED", "REJECTED"]).optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
});

export const rejectProviderSchema = z
  .object({ reason: z.string().trim().min(5, "Give a short reason the provider can act on").max(500) })
  .strict();
