import { z } from "zod";
import { nameField } from "./common.js";
import { normalizePhone } from "../utils/phone.js";

// Workers log in with their phone number, so it is required.
const workerPhone = z.string().transform((v, ctx) => {
  const phone = normalizePhone(v);
  if (!phone) {
    ctx.addIssue({ code: "custom", message: "Enter an 11-digit mobile number starting with 03, e.g. 03001234567" });
    return z.NEVER;
  }
  return phone;
});

const experience = z.number().int().min(0).max(60).nullable();

export const createWorkerSchema = z
  .object({
    fullName: nameField,
    phone: workerPhone,
    categoryIds: z.array(z.uuid()).min(1, "Choose at least one skill").max(18),
    experienceYears: experience.optional(),
  })
  .strict();

export const updateWorkerSchema = z
  .object({
    fullName: nameField.optional(),
    phone: workerPhone.optional(),
    categoryIds: z.array(z.uuid()).min(1, "Choose at least one skill").max(18).optional(),
    experienceYears: experience.optional(),
  })
  .strict()
  .refine((d) => Object.keys(d).length > 0, "Nothing to update");

export const availabilitySchema = z.object({ status: z.enum(["AVAILABLE", "OFFLINE"]) }).strict();

export const onlineSchema = z.object({ isOnline: z.boolean() }).strict();
