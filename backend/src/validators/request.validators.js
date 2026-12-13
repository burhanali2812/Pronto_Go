import { z } from "zod";
import { REQUEST_OPTIONS as O } from "../config/requestOptions.js";
import { optionalText } from "./common.js";

const oneOf = (values, label) =>
  z.number().int().refine((v) => values.includes(v), `Choose ${label}: ${values.join(", ")}`);

const serviceItem = z
  .object({
    categoryId: z.uuid("Choose a service"),
    serviceId: z.uuid().nullable().optional(), // problem type; null = "Something else"
  })
  .strict();

// `services` (1–3, main service first). The single `categoryId`/`serviceId` form is still accepted.
export const createRequestSchema = z
  .object({
    services: z
      .array(serviceItem)
      .min(1, "Choose a service")
      .max(O.maxServicesPerRequest, `Choose up to ${O.maxServicesPerRequest} services`)
      .optional(),
    categoryId: z.uuid("Choose a service").optional(),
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
    if (!d.services && !d.categoryId) ctx.addIssue({ code: "custom", path: ["services"], message: "Choose a service" });
    if (d.services && new Set(d.services.map((s) => s.categoryId)).size !== d.services.length) {
      ctx.addIssue({ code: "custom", path: ["services"], message: "Each service can be chosen once" });
    }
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

// GET /requests/combinable?categoryIds=a,b — services already chosen (1 to max-1).
export const combinableQuerySchema = z
  .object({
    categoryIds: z
      .string()
      .transform((s) => [...new Set(s.split(",").map((x) => x.trim()).filter(Boolean))])
      .pipe(z.array(z.uuid("Invalid service")).min(1, "Choose a service").max(O.maxServicesPerRequest - 1)),
  })
  .strict();

export const offerParams = z.object({ id: z.uuid("Invalid id"), offerId: z.uuid("Invalid offer id") });

// Customer cancelling a request (or its job before the worker sets off). The note goes to the business.
export const cancelRequestSchema = z.object({ note: optionalText(300) }).strict().default({}); // the body is optional
