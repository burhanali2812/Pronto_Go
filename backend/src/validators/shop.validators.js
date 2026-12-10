import { z } from "zod";

export const shopSearchQuery = z.object({
  latitude: z.coerce.number({ error: "Choose a location" }).min(-90).max(90),
  longitude: z.coerce.number({ error: "Choose a location" }).min(-180).max(180),
  radiusKm: z.coerce.number().int().min(1).max(50).default(10),
  q: z.string().trim().max(80).optional().transform((v) => v || undefined),
  categoryId: z.uuid("Invalid category").optional().or(z.literal("").transform(() => undefined)),
});

const item = {
  type: z.enum(["SERVICE", "PRODUCT"], { error: "Choose service or product" }),
  name: z.string().trim().min(2, "Name is too short").max(120),
  description: z.string().trim().max(500).optional().nullable().transform((v) => v || null),
  priceAmount: z.number().int("Enter whole rupees").min(1).max(1_000_000).nullable().optional(),
};

export const createCatalogItemSchema = z.object(item).strict();
export const updateCatalogItemSchema = z
  .object({ ...item, isActive: z.boolean() })
  .partial()
  .strict()
  .refine((v) => Object.keys(v).length > 0, "Nothing to update");
