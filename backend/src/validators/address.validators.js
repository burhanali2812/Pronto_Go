import { z } from "zod";
import { optionalText } from "./common.js";

const addressFields = {
  label: z.string().trim().min(1, "Label is required").max(40),
  addressLine: z.string().trim().min(3, "Address is required").max(255),
  city: optionalText(80),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  isDefault: z.boolean().optional(),
};

export const createAddressSchema = z.object(addressFields).strict();
export const updateAddressSchema = z
  .object(addressFields)
  .partial()
  .strict()
  .refine((d) => Object.keys(d).length > 0, "Nothing to update");
