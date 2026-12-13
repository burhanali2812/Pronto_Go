import { useCallback, useEffect, useState } from "react";
import { Scale } from "lucide-react";
import { addPenalty, liftSuspension, listPenalties } from "../../services/admin.service.js";
import { getErrorMessage, getFieldErrors } from "../../services/api.js";
import Card from "../../components/ui/Card.jsx";
import Alert from "../../components/ui/Alert.jsx";
import Button from "../../components/ui/Button.jsx";
import TextField from "../../components/ui/TextField.jsx";
import ChoiceChips from "../../components/ChoiceChips.jsx";
import { PenaltyItem, rupees } from "../provider/PenaltiesPage.jsx";
import { SettleButtons } from "./AdminPenaltiesPage.jsx";
import { MANUAL_REASONS } from "./AdminReportDetailPage.jsx";

// Admin: a business's dues, suspension and penalties, with manual penalty and lift-suspension actions.
export default function ProviderPenaltiesCard({ providerId, standing, onChanged }) {
  const [penalties, setPenalties] = useState(null);
  const [form, setForm] = useState(null); // null = closed
  const [errors, setErrors] = useState({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");

  const load = useCallback(async () => {
    try {
      setPenalties(await listPenalties({ providerId }));
    } catch (e) {
      setError(getErrorMessage(e));
      setPenalties([]);
    }
  }, [providerId]);
  useEffect(() => {
    load();
  }, [load]);

  const refresh = () => {
    load();
    onChanged();
  };

  async function submit(e) {
    e.preventDefault();
    setBusy("add");
    setErrors({});
    setError("");
    try {
      await addPenalty(providerId, { reason: form.reason, amount: Number(form.amount), note: form.note.trim() });
      setForm(null);
      refresh();
    } catch (err) {
      setErrors(getFieldErrors(err));
      setError(getErrorMessage(err));
    } finally {
      setBusy("");
    }
  }

  async function lift() {
    if (!window.confirm("Lift the suspension now? The business can go online again (if its dues are under the limit).")) return;
    setBusy("lift");
    setError("");
    try {
      await liftSuspension(providerId);
      refresh();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusy("");
    }
  }

  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-semibold">
          <Scale aria-hidden="true" className="h-4 w-4 text-brand-600" /> Penalties
        </h2>
        {!form && (
          <Button variant="secondary" className="min-h-9 px-3 py-1.5 text-xs" onClick={() => setForm({ reason: "MISUSE", amount: "", note: "" })}>
            Add penalty
          </Button>
        )}
      </div>

      <dl className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
        <div>
          <dt className="text-ink-muted">Unpaid dues</dt>
          <dd className={`font-semibold ${standing.dues > standing.duesLimit ? "text-red-700" : ""}`}>
            {rupees(standing.dues)} <span className="font-normal text-ink-muted">/ {rupees(standing.duesLimit)}</span>
          </dd>
        </div>
        <div>
          <dt className="text-ink-muted">Cancellations ({standing.settings.repeatWindowDays} days)</dt>
          <dd className="font-semibold">{standing.recentCancellations}</dd>
        </div>
        <div>
          <dt className="text-ink-muted">Status</dt>
          <dd className={`font-semibold ${standing.blocked ? "text-red-700" : "text-teal"}`}>{standing.blocked ? "Blocked from going online" : "OK"}</dd>
        </div>
      </dl>
      {standing.suspendedUntil && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-800">
          <span>Suspended until {new Date(standing.suspendedUntil).toLocaleString("en-PK", { dateStyle: "medium", timeStyle: "short" })}</span>
          <Button variant="secondary" className="min-h-9 px-3 py-1.5 text-xs" loading={busy === "lift"} onClick={lift}>
            Lift suspension
          </Button>
        </div>
      )}
      <Alert type="error" className="mt-3">{error}</Alert>

      {form && (
        <form onSubmit={submit} noValidate className="mt-4 space-y-3 rounded-2xl bg-page p-4">
          <ChoiceChips label="Reason" required value={form.reason} onChange={(v) => setForm((f) => ({ ...f, reason: v }))} options={MANUAL_REASONS} error={errors.reason} />
          <TextField label="Amount (Rs)" required type="number" inputMode="numeric" min={1} value={form.amount} onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))} error={errors.amount} />
          <TextField label="Explain the penalty (the business sees this)" required as="textarea" rows={2} maxLength={500} value={form.note} onChange={(e) => setForm((f) => ({ ...f, note: e.target.value }))} error={errors.note} />
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <Button variant="secondary" onClick={() => setForm(null)} disabled={busy === "add"}>
              Cancel
            </Button>
            <Button type="submit" loading={busy === "add"}>
              Add penalty
            </Button>
          </div>
        </form>
      )}

      {penalties?.length === 0 && <p className="mt-4 text-sm text-ink-muted">No penalties for this business.</p>}
      {penalties?.length > 0 && (
        <ul className="mt-3 divide-y divide-line">
          {penalties.map((p) => (
            <PenaltyItem key={p.id} p={p} actions={<SettleButtons penalty={p} onDone={refresh} />} />
          ))}
        </ul>
      )}
    </Card>
  );
}
