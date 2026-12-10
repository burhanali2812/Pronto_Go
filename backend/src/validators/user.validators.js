import { z } from "zod";
import { emailField, phoneField, passwordField, nameField } from "./common.js";

export const updateMeSchema = z
  .object({ fullName: nameField.optional(), email: emailField, phone: phoneField })
  .strict();

export const changePasswordSchema = z
  .object({ currentPassword: z.string().min(1, "Enter your current password").max(200), newPassword: passwordField })
  .strict()
  .refine((d) => d.currentPassword !== d.newPassword, {
    message: "New password must be different",
    path: ["newPassword"],
  });
