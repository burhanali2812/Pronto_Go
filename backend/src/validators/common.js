import { z } from "zod";
import { normalizePhone } from "../utils/phone.js";

// Treat "" / whitespace as "not provided".
const blankToUndefined = (v) => (typeof v === "string" && v.trim() === "" ? undefined : v);

export const emailField = z.preprocess(
  blankToUndefined,
  z.string().trim().toLowerCase().max(254).pipe(z.email("Enter a valid email address")).optional(),
);

export const phoneField = z.preprocess(
  blankToUndefined,
  z
    .string()
    .transform((v, ctx) => {
      const phone = normalizePhone(v);
      if (!phone) {
        ctx.addIssue({ code: "custom", message: "Enter an 11-digit mobile number starting with 03, e.g. 03001234567" });
        return z.NEVER;
      }
      return phone;
    })
    .optional(),
);

// bcrypt only uses the first 72 bytes.
export const passwordField = z
  .string()
  .min(8, "Password must be at least 8 characters")
  .refine((v) => Buffer.byteLength(v, "utf8") <= 72, "Password is too long");

export const nameField = z.string().trim().min(2, "Name is too short").max(120);

export const optionalText = (max) =>
  z.preprocess(blankToUndefined, z.string().trim().max(max).optional());

export const uuidParam = z.object({ id: z.uuid("Invalid id") });
