import { z } from "zod";
import { passwordField, nameField } from "./common.js";
import { normalizePhone } from "../utils/phone.js";

// Sign-up asks for both email and mobile number (decision 2026-12-13); login accepts either.
const requiredEmail = z
  .string({ error: "Enter your email address" })
  .trim()
  .toLowerCase()
  .min(1, "Enter your email address")
  .max(254, "Email is too long")
  .pipe(z.email("Enter a valid email address, e.g. ali@gmail.com"));

const requiredPhone = z
  .string({ error: "Enter your mobile number" })
  .trim()
  .min(1, "Enter your mobile number")
  .transform((value, ctx) => {
    const phone = normalizePhone(value);
    if (!phone) {
      ctx.addIssue({ code: "custom", message: "Enter an 11-digit mobile number starting with 03, e.g. 03001234567" });
      return z.NEVER;
    }
    return phone;
  });

const signupPassword = passwordField.refine((v) => /[A-Za-z]/.test(v) && /\d/.test(v), "Use at least one letter and one number");

const signupFields = { fullName: nameField, email: requiredEmail, phone: requiredPhone, password: signupPassword };

// Step 1: check the details and email a code.
export const sendSignupCodeSchema = z.object(signupFields).strict();

// Step 2: the same details plus the code from the email.
const registerSchema = z
  .object({ ...signupFields, code: z.string().trim().regex(/^\d{6,10}$/, "Enter the code from the email").optional() })
  .strict();

export const registerCustomerSchema = registerSchema;
export const registerProviderSchema = registerSchema;

export const loginSchema = z
  .object({
    identifier: z.string().trim().min(1, "Enter your email or phone number").max(254),
    password: z.string().min(1, "Enter your password").max(200),
  })
  .strict();
