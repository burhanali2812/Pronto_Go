import { z } from "zod";
import { passwordField, nameField } from "./common.js";
import { normalizePhone } from "../utils/phone.js";

// One "email or phone" field keeps sign-up to three inputs.
const contactField = z
  .string()
  .trim()
  .min(1, "Enter your email or phone number")
  .max(254)
  .transform((value, ctx) => {
    if (value.includes("@")) {
      const email = value.toLowerCase();
      if (!z.email().safeParse(email).success) {
        ctx.addIssue({ code: "custom", message: "Enter a valid email address" });
        return z.NEVER;
      }
      return { email };
    }
    const phone = normalizePhone(value);
    if (!phone) {
      ctx.addIssue({ code: "custom", message: "Enter a valid email, or an 11-digit mobile number starting with 03, e.g. 03001234567" });
      return z.NEVER;
    }
    return { phone };
  });

const registerSchema = z
  .object({ fullName: nameField, contact: contactField, password: passwordField })
  .strict()
  .transform(({ contact, ...rest }) => ({ ...rest, ...contact }));

export const registerCustomerSchema = registerSchema;
export const registerProviderSchema = registerSchema;

export const loginSchema = z
  .object({
    identifier: z.string().trim().min(1, "Enter your email or phone number").max(254),
    password: z.string().min(1, "Enter your password").max(200),
  })
  .strict();
