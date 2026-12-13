import { z } from "zod";

const note = (max) => z.string().trim().max(max, `Keep it under ${max} characters`).optional();
const rupees = (max) => z.number({ error: "Enter an amount in rupees" }).int("Use whole rupees").min(0, "Cannot be negative").max(max);

// Job cancellation by the business or its worker.
export const cancelJobSchema = z
  .object({
    reason: z.enum(["WORKER_UNAVAILABLE", "CANNOT_REACH_CUSTOMER", "NOT_OUR_SERVICE", "OTHER"], { error: "Choose why you are cancelling" }),
    note: note(300),
  })
  .strict()
  .refine((v) => v.reason !== "OTHER" || (v.note && v.note.length >= 3), { message: "Tell the customer why", path: ["note"] });

// Admin: penalty rules.
export const penaltySettingsSchema = z
  .object({
    cancellationFee: rupees(100_000),
    repeatCount: z.number().int().min(0, "Use 0 to turn this off").max(50),
    repeatWindowDays: z.number().int().min(1, "At least 1 day").max(365),
    repeatFee: rupees(1_000_000),
    suspensionDays: z.number().int().min(0).max(90),
    duesLimit: rupees(1_000_000),
  })
  .strict();

const MANUAL_REASONS = ["MISUSE", "POLICY_VIOLATION", "OTHER"];

export const manualPenaltySchema = z
  .object({
    reason: z.enum(MANUAL_REASONS, { error: "Choose a reason" }),
    amount: rupees(1_000_000).min(1, "Enter an amount"),
    note: z.string().trim().min(5, "Explain the penalty so the business understands it").max(500),
  })
  .strict();

export const settlePenaltySchema = z.object({ note: note(300) }).strict();

export const penaltyListQuery = z.object({
  status: z.enum(["UNPAID", "PAID", "WAIVED"]).optional(),
  providerId: z.uuid().optional(),
});

// Customer report about a job.
export const reportJobSchema = z
  .object({
    reason: z.enum(["NO_SHOW", "RUDE_BEHAVIOUR", "OVERCHARGING", "POOR_WORK", "SAFETY", "OTHER"], { error: "Choose what went wrong" }),
    note: note(500),
  })
  .strict()
  .refine((v) => v.reason !== "OTHER" || (v.note && v.note.length >= 5), { message: "Tell us what happened", path: ["note"] });

export const reportListQuery = z.object({ status: z.enum(["OPEN", "RESOLVED", "DISMISSED"]).optional() });

export const closeReportSchema = z
  .object({
    action: z.enum(["RESOLVE", "DISMISS"], { error: "Choose resolve or dismiss" }),
    note: z.string().trim().min(3, "Add a short note about your decision").max(500),
    penalty: z
      .object({ reason: z.enum(MANUAL_REASONS), amount: rupees(1_000_000).min(1, "Enter an amount"), note: note(500) })
      .strict()
      .optional(),
  })
  .strict();
