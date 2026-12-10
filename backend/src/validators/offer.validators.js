import { z } from "zod";
import { OFFER_OPTIONS as O } from "../config/offerOptions.js";

export const reserveWorkerSchema = z.object({ workerId: z.uuid({ error: "Choose a worker" }) }).strict();

export const submitOfferSchema = z
  .object({
    priceAmount: z
      .number({ error: "Enter a price" })
      .int("Enter the price in whole rupees")
      .min(O.priceMin, `Price must be at least Rs ${O.priceMin}`)
      .max(O.priceMax, `Price must be at most Rs ${O.priceMax.toLocaleString("en-US")}`),
    arrivalMinutes: z
      .number()
      .int("Enter whole minutes")
      .min(O.arrivalMin, `Arrival must be at least ${O.arrivalMin} minutes`)
      .max(O.arrivalMax, `Arrival must be within ${O.arrivalMax} minutes`)
      .optional(),
    atPreferredTime: z.boolean().optional(),
    note: z.string().trim().max(O.noteMax, `Keep the note under ${O.noteMax} characters`).optional(),
    priceType: z.enum(["FIXED", "ESTIMATE"], { error: "Choose fixed price or estimate" }).default("FIXED"),
    inspectionFee: z
      .number()
      .int("Enter the fee in whole rupees")
      .min(0, "Inspection fee cannot be negative")
      .max(O.inspectionFeeMax, `Inspection fee must be at most Rs ${O.inspectionFeeMax.toLocaleString("en-US")}`)
      .optional(),
  })
  .strict()
  .refine((v) => (v.priceType === "ESTIMATE") === (v.inspectionFee !== undefined), {
    message: "Enter an inspection fee for estimates (0 for free inspection)",
    path: ["inspectionFee"],
  })
  .refine((v) => Boolean(v.atPreferredTime) !== (v.arrivalMinutes !== undefined), {
    message: "Choose when your worker will arrive",
    path: ["arrivalMinutes"],
  });
