import { useState } from "react";
import { AlertTriangle } from "lucide-react";
import Dialog from "../ui/Dialog.jsx";
import Button from "../ui/Button.jsx";
import TextField from "../ui/TextField.jsx";
import Alert from "../ui/Alert.jsx";
import { getErrorMessage, getFieldErrors } from "../../services/api.js";

export const CANCEL_REASONS = [
  { value: "WORKER_UNAVAILABLE", label: "Worker is not available" },
  { value: "CANNOT_REACH_CUSTOMER", label: "Could not reach the customer" },
  { value: "NOT_OUR_SERVICE", label: "This work is outside our services" },
  { value: "OTHER", label: "Other reason" },
];

// Cancel an accepted job before work starts. `large` = the worker's big-button style.
// feeText: what the business will be charged, when known (provider screens).
export default function CancelJobDialog({ open, onClose, onCancel, feeText, large = false }) {
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function confirm() {
    const next = {};
    if (!reason) next.reason = "Choose why you are cancelling";
    if (reason === "OTHER" && note.trim().length < 3) next.note = "Tell the customer why";
    setErrors(next);
    if (Object.keys(next).length) return;
    setBusy(true);
    setError("");
    try {
      await onCancel({ reason, ...(note.trim() && { note: note.trim() }) });
      onClose();
    } catch (e) {
      setErrors(getFieldErrors(e));
      setError(getErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onClose={onClose} busy={busy} title="Cancel this job?" description="The customer will be told and can send a new request.">
      <div className="space-y-4">
        <p className="flex gap-2 rounded-2xl bg-peach px-4 py-3 text-sm text-peach-ink">
          <AlertTriangle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            {feeText ?? "Cancelling adds a penalty to your business."} Too many cancellations can suspend the business.
          </span>
        </p>
        <Alert type="error">{error}</Alert>
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">Why are you cancelling?</legend>
          <div className="grid gap-2">
            {CANCEL_REASONS.map((r) => (
              <button
                key={r.value}
                type="button"
                aria-pressed={reason === r.value}
                onClick={() => setReason(r.value)}
                className={`rounded-2xl border px-4 text-left font-semibold transition-colors ${large ? "min-h-14 text-base" : "min-h-11 text-sm"} ${reason === r.value ? "border-navy-900 bg-navy-900 text-white" : "border-line bg-surface text-ink hover:border-brand-200"}`}
              >
                {r.label}
              </button>
            ))}
          </div>
          {errors.reason && <p className="mt-1.5 text-sm text-red-600">{errors.reason}</p>}
        </fieldset>
        <TextField
          label={reason === "OTHER" ? "What happened?" : "Note for the customer (optional)"}
          required={reason === "OTHER"}
          as="textarea"
          rows={2}
          maxLength={300}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          error={errors.note}
        />
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose} disabled={busy} className={large ? "min-h-14 text-base" : ""}>
            Keep the job
          </Button>
          <Button variant="danger" onClick={confirm} loading={busy} className={large ? "min-h-14 text-base" : ""}>
            Cancel job
          </Button>
        </div>
      </div>
    </Dialog>
  );
}

// Shown on a cancelled job. audience: "customer" | "provider" | "worker".
export function CancellationNotice({ cancellation, audience, className = "" }) {
  if (!cancellation) return null;
  const who =
    cancellation.byRole === "CUSTOMER"
      ? audience === "customer" ? "You" : "The customer"
      : cancellation.byRole === "WORKER"
        ? audience === "worker" ? "You" : "The worker"
        : audience === "customer" ? "The business" : "Your business";
  // Customers cancel without a fixed reason; they may leave a note.
  const reason = [cancellation.reasonLabel, cancellation.note && `“${cancellation.note}”`].filter(Boolean).join(" — ");
  return (
    <div role="status" className={`rounded-3xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 ${className}`}>
      <p className="font-semibold">
        {who} cancelled this job on {new Date(cancellation.at).toLocaleString("en-PK", { dateStyle: "medium", timeStyle: "short" })}.
      </p>
      {reason && <p className="mt-0.5">Reason: {reason}</p>}
    </div>
  );
}
