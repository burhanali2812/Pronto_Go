import { z } from "zod";
import { optionalText, phoneField } from "./common.js";

export const updateProviderProfileSchema = z
  .object({
    businessName: z.string().trim().min(2).max(120).optional(),
    description: optionalText(1000),
    businessPhone: phoneField,
    addressLine: optionalText(255),
    city: optionalText(80),
  })
  .strict()
  .refine((d) => Object.keys(d).length > 0, "Nothing to update");
