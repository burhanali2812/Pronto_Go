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

// Names: English letters and single spaces only, 3–60 characters (decision 2026-12-13).
export const nameField = z
  .string({ error: "Enter your full name" })
  .trim()
  .transform((v) => v.replace(/\s+/g, " "))
  .pipe(
    z
      .string()
      .min(3, "Name must be at least 3 letters")
      .max(60, "Name must be 60 characters or fewer")
      .regex(/^[A-Za-z]+( [A-Za-z]+)*$/, "Use English letters and spaces only"),
  );

export const optionalText = (max) =>
  z.preprocess(blankToUndefined, z.string().trim().max(max).optional());

export const uuidParam = z.object({ id: z.uuid("Invalid id") });
