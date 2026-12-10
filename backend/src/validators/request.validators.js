import { z } from "zod";
import { REQUEST_OPTIONS as O } from "../config/requestOptions.js";
import { optionalText } from "./common.js";

const oneOf = (values, label) =>
  z.number().int().refine((v) => values.includes(v), `Choose ${label}: ${values.join(", ")}`);

export const createRequestSchema = z
  .object({
    categoryId: z.uuid("Choose a service"),
    serviceId: z.uuid().nullable().optional(),
    description: z
      .string()
      .trim()
      .min(O.descriptionMin, `Describe the problem in at least ${O.descriptionMin} characters`)
      .max(O.descriptionMax),
    usedVoice: z.boolean().optional().default(false),
    location: z
      .object({
        addressLine: z.string().trim().min(3, "Enter the address").max(255),
        city: optionalText(80),
        latitude: z.number().min(-90).max(90),
        longitude: z.number().min(-180).max(180),
        saveAsLabel: optionalText(40), // optional: also save this location as an address
      })
      .strict(),
    radiusKm: oneOf(O.radiusOptionsKm, "a search radius (km)"),
    responseWindowMinutes: oneOf(O.responseWindowOptions, "a response window (minutes)"),
    preferredTime: z.enum(["ASAP", "SCHEDULED"]),
    preferredAt: z.coerce.date().nullable().optional(),
    imageIds: z.array(z.uuid()).max(O.maxImages, `Add up to ${O.maxImages} photos`).default([]),
  })
  .strict()
  .superRefine((d, ctx) => {
    if (d.preferredTime === "SCHEDULED") {
      if (!d.preferredAt) return ctx.addIssue({ code: "custom", path: ["preferredAt"], message: "Choose a date and time" });
      const now = Date.now();
      if (d.preferredAt.getTime() < now + O.scheduleMinLeadMinutes * 60000) {
        ctx.addIssue({ code: "custom", path: ["preferredAt"], message: `Choose a time at least ${O.scheduleMinLeadMinutes} minutes from now` });
      }
      if (d.preferredAt.getTime() > now + O.scheduleMaxDays * 86400000) {
        ctx.addIssue({ code: "custom", path: ["preferredAt"], message: `Choose a time within the next ${O.scheduleMaxDays} days` });
      }
    }
    if (new Set(d.imageIds).size !== d.imageIds.length) ctx.addIssue({ code: "custom", path: ["imageIds"], message: "Duplicate photo" });
  });

export const expandRequestSchema = z
  .object({
    radiusKm: z.number().int().refine((v) => O.radiusOptionsKm.includes(v), "Choose a valid search area"),
  })
  .strict();

export const offerParams = z.object({ id: z.uuid("Invalid id"), offerId: z.uuid("Invalid offer id") });
