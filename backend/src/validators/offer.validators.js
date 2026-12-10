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
  })
  .strict()
  .refine((v) => Boolean(v.atPreferredTime) !== (v.arrivalMinutes !== undefined), {
    message: "Choose when your worker will arrive",
    path: ["arrivalMinutes"],
  });
