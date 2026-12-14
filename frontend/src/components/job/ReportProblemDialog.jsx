import { useState } from "react";
import Dialog from "../ui/Dialog.jsx";
import Button from "../ui/Button.jsx";
import TextField from "../ui/TextField.jsx";
import Alert from "../ui/Alert.jsx";
import { getErrorMessage, getFieldErrors } from "../../services/api.js";

const REASONS = [
  { value: "NO_SHOW", label: "Worker did not come" },
  { value: "RUDE_BEHAVIOUR", label: "Rude or unprofessional behaviour" },
  { value: "OVERCHARGING", label: "Asked for more money than agreed" },
  { value: "POOR_WORK", label: "Poor quality work" },
  { value: "SAFETY", label: "Safety concern" },
  { value: "OTHER", label: "Something else" },
];

// Customer reports a problem with the job; an admin reviews it.
export default function ReportProblemDialog({ open, onClose, onReport }) {
  const [reason, setReason] = useState("");
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function send() {
    const next = {};
    if (!reason) next.reason = "Choose what went wrong";
    if (reason === "OTHER" && note.trim().length < 5) next.note = "Tell us what happened";
    setErrors(next);
    if (Object.keys(next).length) return;
    setBusy(true);
    setError("");
    try {
      await onReport({ reason, ...(note.trim() && { note: note.trim() }) });
      onClose();
    } catch (e) {
      setErrors(getFieldErrors(e));
      setError(getErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onClose={onClose} busy={busy} title="Report a problem" description="Our team reviews every report. The business does not see your note.">
      <div className="space-y-4">
        <Alert type="error">{error}</Alert>
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">What went wrong?</legend>
          <div className="grid gap-2 sm:grid-cols-2">
            {REASONS.map((r) => (
              <button
                key={r.value}
                type="button"
                aria-pressed={reason === r.value}
                onClick={() => setReason(r.value)}
                className={`min-h-11 rounded-2xl border px-4 py-2 text-left text-sm font-semibold transition-colors ${reason === r.value ? "border-navy-900 bg-navy-900 text-white" : "border-line bg-surface text-ink hover:border-brand-200"}`}
              >
                {r.label}
              </button>
            ))}
          </div>
          {errors.reason && <p className="mt-1.5 text-sm text-red-600">{errors.reason}</p>}
        </fieldset>
        <TextField
          label={reason === "OTHER" ? "What happened?" : "Details (optional)"}
          required={reason === "OTHER"}
          as="textarea"
          rows={3}
          maxLength={500}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          error={errors.note}
        />
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Not now
          </Button>
          <Button onClick={send} loading={busy}>
            Send report
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
