import { useCallback, useEffect, useState } from "react";
import { Scale, Settings2 } from "lucide-react";
import { getPenaltySettings, listPenalties, markPenaltyPaid, savePenaltySettings, waivePenalty } from "../../services/admin.service.js";
import { getErrorMessage, getFieldErrors } from "../../services/api.js";
import PageHeader from "../../components/ui/PageHeader.jsx";
import Card from "../../components/ui/Card.jsx";
import Alert from "../../components/ui/Alert.jsx";
import Button from "../../components/ui/Button.jsx";
import TextField from "../../components/ui/TextField.jsx";
import Segmented from "../../components/ui/Segmented.jsx";
import EmptyState from "../../components/ui/EmptyState.jsx";
import { ListSkeleton } from "../../components/ui/PageSkeleton.jsx";
import { PenaltyItem } from "../provider/PenaltiesPage.jsx";

const FIELDS = [
  { key: "cancellationFee", label: "Fee per cancelled job (Rs)", hint: "Charged each time a business or its worker cancels an accepted job. 0 = no charge." },
  { key: "repeatCount", label: "Cancellations before extra penalty", hint: "0 turns the repeat rule off." },
  { key: "repeatWindowDays", label: "…within this many days", hint: "Counting window for the rule above." },
  { key: "repeatFee", label: "Extra fee when the limit is reached (Rs)", hint: "Added on top of the per-job fee." },
  { key: "suspensionDays", label: "Suspension when the limit is reached (days)", hint: "The business cannot go online. 0 = no suspension." },
  { key: "duesLimit", label: "Unpaid dues limit (Rs)", hint: "Above this, the business cannot go online until it pays." },
];

// Mark paid / waive buttons for an unpaid penalty (also used on the provider detail page).
export function SettleButtons({ penalty, onDone }) {
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  if (penalty.status !== "UNPAID") return null;
  async function act(kind) {
    if (kind === "waive" && !window.confirm(`Waive this Rs ${penalty.amount} penalty? The business will not have to pay it.`)) return;
    setBusy(kind);
    setError("");
    try {
      await (kind === "paid" ? markPenaltyPaid(penalty.id) : waivePenalty(penalty.id));
      onDone();
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setBusy("");
    }
  }
  return (
    <>
      <Button className="min-h-9 px-3 py-1.5 text-xs" loading={busy === "paid"} disabled={Boolean(busy)} onClick={() => act("paid")}>
        Mark paid
      </Button>
      <Button variant="secondary" className="min-h-9 px-3 py-1.5 text-xs" loading={busy === "waive"} disabled={Boolean(busy)} onClick={() => act("waive")}>
        Waive
      </Button>
      {error && <span className="w-full text-xs text-red-600">{error}</span>}
    </>
  );
}

function SettingsForm() {
  const [values, setValues] = useState(null);
  const [errors, setErrors] = useState({});
  const [feedback, setFeedback] = useState({ type: "", text: "" });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    getPenaltySettings()
      .then((s) => setValues(Object.fromEntries(FIELDS.map((f) => [f.key, String(s[f.key])]))))
      .catch((e) => setFeedback({ type: "error", text: getErrorMessage(e) }));
  }, []);

  async function save(e) {
    e.preventDefault();
    setSaving(true);
    setErrors({});
    setFeedback({ type: "", text: "" });
    try {
      const body = Object.fromEntries(FIELDS.map((f) => [f.key, Number(values[f.key])]));
      const saved = await savePenaltySettings(body);
      setValues(Object.fromEntries(FIELDS.map((f) => [f.key, String(saved[f.key])])));
      setFeedback({ type: "success", text: "Rules saved. They apply to new cancellations from now on." });
    } catch (err) {
      setErrors(getFieldErrors(err));
      setFeedback({ type: "error", text: getErrorMessage(err) });
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <h2 className="flex items-center gap-2 text-sm font-bold">
        <Settings2 aria-hidden="true" className="h-4 w-4 text-brand-600" /> Penalty rules
      </h2>
      {!values && !feedback.text && <ListSkeleton label="Loading rules…" />}
      {values && (
        <form onSubmit={save} noValidate className="mt-3 space-y-4">
          <Alert type={feedback.type || "info"}>{feedback.text}</Alert>
          <div className="grid gap-4 sm:grid-cols-2">
            {FIELDS.map((f) => (
              <TextField
                key={f.key}
                label={f.label}
                required
                hint={f.hint}
                type="number"
                inputMode="numeric"
                min={0}
                value={values[f.key]}
                onChange={(e) => setValues((v) => ({ ...v, [f.key]: e.target.value }))}
                error={errors[f.key]}
              />
            ))}
          </div>
          <Button type="submit" loading={saving} className="w-full sm:w-auto">
            Save rules
          </Button>
        </form>
      )}
      {!values && feedback.type === "error" && <Alert type="error">{feedback.text}</Alert>}
    </Card>
  );
}

export default function AdminPenaltiesPage() {
  const [status, setStatus] = useState("UNPAID");
  const [penalties, setPenalties] = useState(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setError("");
    try {
      setPenalties(await listPenalties(status ? { status } : {}));
    } catch (e) {
      setError(getErrorMessage(e));
      setPenalties([]);
    }
  }, [status]);
  useEffect(() => {
    setPenalties(null);
    load();
  }, [load]);

  return (
    <div className="max-w-5xl space-y-5">
      <PageHeader icon={Scale} title="Penalties" subtitle="Set the rules, record payments and waive penalties." />
      <SettingsForm />
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-bold">Penalties</h2>
          <Segmented
            label="Show"
            value={status}
            onChange={setStatus}
            options={[
              { value: "UNPAID", label: "Unpaid" },
              { value: "PAID", label: "Paid" },
              { value: "WAIVED", label: "Waived" },
              { value: "", label: "All" },
            ]}
          />
        </div>
        <Alert type="error" className="mt-3">{error}</Alert>
        {penalties === null && <ListSkeleton label="Loading penalties…" />}
        {penalties?.length === 0 && <EmptyState icon={Scale} title="Nothing here" text="No penalties with this status." className="mt-4" />}
        {penalties?.length > 0 && (
          <ul className="mt-2 divide-y divide-line">
            {penalties.map((p) => (
              <PenaltyItem key={p.id} p={p} showBusiness actions={<SettleButtons penalty={p} onDone={load} />} />
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
