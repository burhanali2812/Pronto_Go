import { z } from "zod";
import { emailField, phoneField, passwordField, nameField } from "./common.js";

const requireEmailOrPhone = (data) => Boolean(data.email || data.phone);
const emailOrPhoneIssue = { message: "Provide an email address or phone number", path: ["email"] };

export const registerCustomerSchema = z
  .object({ fullName: nameField, email: emailField, phone: phoneField, password: passwordField })
  .strict()
  .refine(requireEmailOrPhone, emailOrPhoneIssue);

export const registerProviderSchema = z
  .object({
    fullName: nameField,
    email: emailField,
    phone: phoneField,
    password: passwordField,
    businessName: z.string().trim().min(2, "Business name is too short").max(120),
  })
  .strict()
  .refine(requireEmailOrPhone, emailOrPhoneIssue);

export const loginSchema = z
  .object({
    identifier: z.string().trim().min(1, "Enter your email or phone number").max(254),
    password: z.string().min(1, "Enter your password").max(200),
  })
  .strict();
