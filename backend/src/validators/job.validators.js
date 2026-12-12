import { z } from "zod";
import { OFFER_OPTIONS as O } from "../config/offerOptions.js";
import { FINDINGS } from "../services/job.service.js";

export const jobPhotoParams = z.object({ id: z.uuid("Invalid id"), photoId: z.uuid("Invalid photo id") });

export const jobListQuery = z.object({ scope: z.enum(["active", "past"]).default("active") });

export const inspectionSchema = z
  .object({
    findings: z.array(z.enum(FINDINGS, { error: "Choose what you found" })).min(1, "Choose what you found").max(FINDINGS.length),
    note: z.string().trim().max(300, "Keep the note under 300 characters").optional(),
    action: z.enum(["CONTINUE", "REVISE"], { error: "Choose start work or new price" }),
    amount: z
      .number({ error: "Enter the new price" })
      .int("Enter the price in whole rupees")
      .min(O.priceMin, `Price must be at least Rs ${O.priceMin}`)
      .max(O.priceMax, `Price must be at most Rs ${O.priceMax.toLocaleString("en-US")}`)
      .optional(),
    reason: z.string().trim().max(300, "Keep the reason under 300 characters").optional(),
  })
  .strict()
  .refine((v) => (v.action === "REVISE") === (v.amount !== undefined), { message: "Enter the new price", path: ["amount"] })
  .refine((v) => v.action !== "REVISE" || (v.reason && v.reason.length >= 3), { message: "Tell the customer why the price changed", path: ["reason"] });

export const workerLocationSchema = z
  .object({
    latitude: z.number({ error: "Location is missing" }).min(-90).max(90),
    longitude: z.number({ error: "Location is missing" }).min(-180).max(180),
  })
  .strict();

export const paymentSchema = z
  .object({ amount: z.number({ error: "Enter the amount received" }).int("Enter whole rupees").min(0).max(O.priceMax) })
  .strict();

export const priceDecisionSchema = z.object({ approve: z.boolean({ error: "Choose approve or reject" }) }).strict();
