import { useState } from "react";
import { Check, X } from "lucide-react";
import Card from "../ui/Card.jsx";
import Button from "../ui/Button.jsx";
import Alert from "../ui/Alert.jsx";
import { formatPrice } from "../OfferCards.jsx";
import { FINDING_LABELS } from "./JobParts.jsx";

// Customer answers a revised price after inspection. Nothing extra is charged without approval.
export default function PriceApprovalCard({ job, onDecide }) {
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState("");
  const rev = job.pendingRevision;
  const fee = job.inspectionFee ?? 0;

  async function decide(approve) {
    const message = approve
      ? `Approve the new price of ${formatPrice(rev.amount)}? The worker will start the work.`
      : `Decline the new price? No work will be done and you pay only the inspection fee of ${formatPrice(fee)}.`;
    if (!window.confirm(message)) return;
    setBusy(approve ? "approve" : "reject");
    setError("");
    try {
      await onDecide(approve);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <Card className="ring-2 ring-amber-300">
      <h2 className="text-lg font-semibold">New price after inspection</h2>
      <p className="mt-1 text-sm text-ink-secondary">The worker checked the problem. Work starts only if you approve.</p>

      <dl className="mt-4 grid grid-cols-2 gap-2 text-sm">
        <div className="rounded-lg bg-slate-50 p-3">
          <dt className="text-xs text-ink-secondary">Estimate in offer</dt>
          <dd className="text-lg font-semibold tabular-nums text-ink-secondary line-through">{formatPrice(job.estimatedPrice)}</dd>
        </div>
        <div className="rounded-lg bg-amber-50 p-3">
          <dt className="text-xs text-amber-800">New price</dt>
          <dd className="text-2xl font-bold tabular-nums">{formatPrice(rev.amount)}</dd>
        </div>
      </dl>

      {rev.reason && (
        <div className="mt-3 text-sm">
          <p className="font-medium">Why the price changed</p>
          <p dir="auto" className="mt-1 text-ink-secondary">{rev.reason}</p>
        </div>
      )}
      {job.inspection.findings.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-2">
          {job.inspection.findings.map((f) => (
            <li key={f} className="rounded-full bg-slate-100 px-3 py-1 text-xs">
              {FINDING_LABELS[f] ?? f}
            </li>
          ))}
        </ul>
      )}
      {job.inspection.note && <p dir="auto" className="mt-2 text-sm text-ink-secondary">{job.inspection.note}</p>}

      <p className="mt-4 rounded-lg bg-slate-50 p-3 text-sm">
        If you decline, no work is done and you pay only the inspection fee: <span className="font-semibold">{formatPrice(fee)}</span>
      </p>

      <Alert type="error" className="mt-3">{error}</Alert>
      <div className="mt-4 grid gap-2 sm:grid-cols-2">
        <Button onClick={() => decide(true)} loading={busy === "approve"} disabled={Boolean(busy)} className="w-full">
          <Check aria-hidden="true" className="h-4 w-4" /> Approve {formatPrice(rev.amount)}
        </Button>
        <Button variant="secondary" onClick={() => decide(false)} loading={busy === "reject"} disabled={Boolean(busy)} className="w-full">
          <X aria-hidden="true" className="h-4 w-4" /> Decline
        </Button>
      </div>
    </Card>
  );
}
