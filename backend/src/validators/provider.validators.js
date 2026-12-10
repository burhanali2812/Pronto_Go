import { z } from "zod";
import { optionalText, phoneField } from "./common.js";
import { normalizeCnic } from "../services/verification/documentMatching.js";

export const COVERAGE_RADIUS_OPTIONS = [3, 5, 10, 15, 20, 30];

// Partial update used by both the setup wizard and the profile page.
export const updateProviderBusinessSchema = z
  .object({
    businessName: z.string().trim().min(2, "Business name is too short").max(120).optional(),
    description: optionalText(1000),
    businessPhone: phoneField,
    addressLine: z.string().trim().min(5, "Enter the full shop address").max(255).optional(),
    city: optionalText(80),
    latitude: z.number().min(-90).max(90).optional(),
    longitude: z.number().min(-180).max(180).optional(),
    coverageRadiusKm: z
      .number()
      .int()
      .refine((v) => COVERAGE_RADIUS_OPTIONS.includes(v), `Choose one of ${COVERAGE_RADIUS_OPTIONS.join(", ")} km`)
      .optional(),
    categoryIds: z.array(z.uuid()).min(1, "Choose at least one service category").max(18).optional(),
  })
  .strict()
  .refine((d) => Object.keys(d).length > 0, "Nothing to update")
  .refine((d) => (d.latitude === undefined) === (d.longitude === undefined), {
    message: "Latitude and longitude must be sent together",
    path: ["latitude"],
  });

export const documentTypeParam = z.object({
  type: z
    .enum(["cnic-front", "utility-bill"])
    .transform((t) => (t === "cnic-front" ? "CNIC_FRONT" : "UTILITY_BILL")),
});

export const submitVerificationSchema = z
  .object({
    cnicName: z.string().trim().min(3, "Enter your name exactly as on your CNIC").max(120),
    cnicNumber: z
      .string()
      .trim()
      .transform((v, ctx) => {
        const cnic = normalizeCnic(v);
        if (!cnic) {
          ctx.addIssue({ code: "custom", message: "Enter your 13-digit CNIC number, e.g. 35202-1234567-1" });
          return z.NEVER;
        }
        return cnic;
      }),
  })
  .strict();

export const preferencesSchema = z
  .object({
    descriptionLanguage: z.enum(["URDU", "ROMAN_URDU"], { error: "Choose Urdu or Roman Urdu" }),
  })
  .strict();
