import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import { Flag } from "lucide-react";
import { closeReport, getReport } from "../../services/admin.service.js";
import { getErrorMessage, getFieldErrors } from "../../services/api.js";
import { formatPhone } from "../../utils/phone.js";
import PageHeader from "../../components/ui/PageHeader.jsx";
import Card from "../../components/ui/Card.jsx";
import Alert from "../../components/ui/Alert.jsx";
import Button from "../../components/ui/Button.jsx";
import TextField from "../../components/ui/TextField.jsx";
import ChoiceChips from "../../components/ChoiceChips.jsx";
import { ListSkeleton } from "../../components/ui/PageSkeleton.jsx";
import { REPORT_STATUS } from "./AdminReportsPage.jsx";
import { rupees } from "../provider/PenaltiesPage.jsx";

export const MANUAL_REASONS = [
  { value: "MISUSE", label: "Misuse" },
  { value: "POLICY_VIOLATION", label: "Policy violation" },
  { value: "OTHER", label: "Other" },
];

function Row({ label, children }) {
  return (
    <div className="flex flex-col gap-0.5 py-2 sm:flex-row sm:gap-4">
      <dt className="w-36 shrink-0 text-sm text-ink-muted">{label}</dt>
      <dd className="text-sm">{children}</dd>
    </div>
  );
}

function Decision({ report, onDone }) {
  const [action, setAction] = useState("RESOLVE");
  const [note, setNote] = useState("");
  const [withPenalty, setWithPenalty] = useState(false);
  const [penalty, setPenalty] = useState({ reason: "MISUSE", amount: "" });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    const next = {};
    if (note.trim().length < 3) next.note = "Add a short note about your decision";
    if (action === "RESOLVE" && withPenalty && !(Number(penalty.amount) >= 1)) next.amount = "Enter an amount";
    setErrors(next);
    if (Object.keys(next).length) return;
    setBusy(true);
    setError("");
    try {
      const body = { action, note: note.trim(), ...(action === "RESOLVE" && withPenalty && { penalty: { reason: penalty.reason, amount: Number(penalty.amount) } }) };
      onDone(await closeReport(report.id, body));
    } catch (err) {
      const fields = getFieldErrors(err);
      setErrors({ ...fields, amount: fields["penalty.amount"] ?? fields.amount });
      setError(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <h2 className="text-sm font-bold">Your decision</h2>
      <form onSubmit={submit} noValidate className="mt-3 space-y-4">
        <Alert type="error">{error}</Alert>
        <ChoiceChips
          label="Outcome" required
          value={action}
          onChange={setAction}
          options={[
            { value: "RESOLVE", label: "Take action" },
            { value: "DISMISS", label: "Dismiss" },
          ]}
        />
        {action === "RESOLVE" && (
          <div className="space-y-3 rounded-2xl bg-page p-4">
            <label className="flex min-h-11 items-center gap-3 text-sm font-semibold">
              <input type="checkbox" checked={withPenalty} onChange={(e) => setWithPenalty(e.target.checked)} className="h-5 w-5 accent-brand-600" />
              Add a penalty to {report.provider.businessName}
            </label>
            {withPenalty && (
              <>
                <ChoiceChips label="Penalty reason" required value={penalty.reason} onChange={(v) => setPenalty((p) => ({ ...p, reason: v }))} options={MANUAL_REASONS} />
                <TextField
                  label="Amount (Rs)" required
                  type="number"
                  inputMode="numeric"
                  min={1}
                  value={penalty.amount}
                  onChange={(e) => setPenalty((p) => ({ ...p, amount: e.target.value }))}
                  error={errors.amount}
                />
              </>
            )}
          </div>
        )}
        <TextField label="Note (kept with the report)" required as="textarea" rows={3} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} error={errors.note} />
        <Button type="submit" loading={busy} variant={action === "DISMISS" ? "secondary" : "primary"} className="w-full sm:w-auto">
          {action === "DISMISS" ? "Dismiss report" : withPenalty ? "Resolve and add penalty" : "Resolve report"}
        </Button>
      </form>
    </Card>
  );
}

export default function AdminReportDetailPage() {
  const { id } = useParams();
  const [report, setReport] = useState(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      setReport(await getReport(id));
    } catch (e) {
      setError(getErrorMessage(e));
    }
  }, [id]);
  useEffect(() => {
    load();
  }, [load]);

  if (error) return <Alert type="error">{error}</Alert>;
  if (!report) return <ListSkeleton label="Loading report…" />;
  const s = REPORT_STATUS[report.status];

  return (
    <div className="max-w-4xl space-y-5">
      <PageHeader back={{ to: "/admin/reports", label: "Reports" }} icon={Flag} title={report.reasonLabel} badge={<span className={`badge ${s.cls}`}>{s.label}</span>} />
      <Card>
        <dl className="divide-y divide-line">
          <Row label="Reported">{new Date(report.createdAt).toLocaleString("en-PK", { dateStyle: "medium", timeStyle: "short" })}</Row>
          <Row label="Customer">
            {report.customer.fullName}
            {(report.customer.phone || report.customer.email) && <span className="text-ink-secondary"> · {formatPhone(report.customer.phone) || report.customer.email}</span>}
          </Row>
          <Row label="Business">
            <Link to={`/admin/providers/${report.provider.id}`} className="font-semibold text-brand-600 hover:underline">
              {report.provider.businessName}
            </Link>
          </Row>
          <Row label="Worker">{report.job.workerName}</Row>
          <Row label="Job">
            {[report.job.category, rupees(report.job.agreedPrice), report.job.status.replaceAll("_", " ").toLowerCase()].filter(Boolean).join(" · ")}
          </Row>
          <Row label="What happened">
            <span dir="auto" className="whitespace-pre-line">{report.note || "No details given."}</span>
          </Row>
          {report.status !== "OPEN" && (
            <Row label="Decision">
              {report.resolutionNote} <span className="text-ink-muted">— {report.resolvedBy ?? "admin"}, {new Date(report.resolvedAt).toLocaleDateString("en-PK")}</span>
            </Row>
          )}
          {report.penalties.length > 0 && (
            <Row label="Penalty">{report.penalties.map((p) => `${rupees(p.amount)} · ${p.reasonLabel} (${p.status.toLowerCase()})`).join(", ")}</Row>
          )}
        </dl>
      </Card>
      {report.status === "OPEN" && <Decision report={report} onDone={setReport} />}
    </div>
  );
}
