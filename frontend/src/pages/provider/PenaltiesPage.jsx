import { useCallback, useEffect, useState } from "react";
import { Ban, CircleCheck, Gavel, Scale } from "lucide-react";
import { getMyPenalties } from "../../services/provider.service.js";
import { getErrorMessage } from "../../services/api.js";
import { useSocketEvent } from "../../hooks/useSocketEvent.js";
import PageHeader from "../../components/ui/PageHeader.jsx";
import Card from "../../components/ui/Card.jsx";
import Alert from "../../components/ui/Alert.jsx";
import EmptyState from "../../components/ui/EmptyState.jsx";
import { ListSkeleton } from "../../components/ui/PageSkeleton.jsx";

export const rupees = (n) => `Rs ${Number(n ?? 0).toLocaleString("en-PK")}`;
export const PENALTY_STATUS = {
  UNPAID: { label: "Unpaid", cls: "badge-red" },
  PAID: { label: "Paid", cls: "badge-green" },
  WAIVED: { label: "Waived", cls: "badge-gray" },
};
const day = (d) => new Date(d).toLocaleDateString("en-PK", { day: "numeric", month: "short", year: "numeric" });

// One penalty row; shared with the admin pages.
export function PenaltyItem({ p, showBusiness = false, actions = null }) {
  const s = PENALTY_STATUS[p.status];
  return (
    <li className="flex flex-col gap-2 py-3 sm:flex-row sm:items-start sm:justify-between">
      <div className="min-w-0">
        <p className="font-semibold">
          {rupees(p.amount)} · {p.reasonLabel}
          {showBusiness && p.provider && <span className="font-normal text-ink-secondary"> — {p.provider.businessName}</span>}
        </p>
        {p.note && <p className="text-sm text-ink-secondary">{p.note}</p>}
        <p className="mt-0.5 text-xs text-ink-muted">
          {day(p.createdAt)} · {p.automatic ? "Added automatically" : `Added by ${p.issuedBy ?? "an admin"}`}
          {p.resolvedAt && ` · ${p.status === "PAID" ? "Paid" : "Waived"} ${day(p.resolvedAt)}`}
          {p.resolutionNote && ` — ${p.resolutionNote}`}
        </p>
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-2">
        <span className={`badge ${s.cls}`}>{s.label}</span>
        {actions}
      </div>
    </li>
  );
}

export default function PenaltiesPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      setData(await getMyPenalties());
      setError("");
    } catch (e) {
      setError(getErrorMessage(e));
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);
  useSocketEvent("penalty:updated", load, { onReconnect: load });

  return (
    <div className="max-w-4xl">
      <PageHeader icon={Scale} title="Penalties" subtitle="Charges for cancelled jobs or rule problems, and what you owe ProntoGo." />
      <Alert type="error" className="mb-4">{error}</Alert>
      {!data && !error && <ListSkeleton label="Loading penalties…" />}
      {data && <Content data={data} />}
    </div>
  );
}

function Content({ data }) {
  const { standing, penalties } = data;
  const s = standing.settings;
  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <p className="text-xs font-semibold tracking-wide text-ink-muted uppercase">Unpaid dues</p>
          <p className={`mt-1 text-3xl font-extrabold tracking-tight ${standing.dues > 0 ? "text-red-700" : ""}`}>{rupees(standing.dues)}</p>
          <p className="mt-1 text-sm text-ink-secondary">Limit {rupees(standing.duesLimit)}. Pay ProntoGo in cash or by bank transfer; an admin then marks it paid.</p>
        </Card>
        <Card>
          <p className="text-xs font-semibold tracking-wide text-ink-muted uppercase">Your status</p>
          {standing.blocked ? (
            <p className="mt-2 flex gap-2 font-semibold text-red-700">
              <Ban aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0" /> {standing.blockedReason}
            </p>
          ) : (
            <p className="mt-2 flex gap-2 font-semibold text-teal">
              <CircleCheck aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0" /> You can go online and take requests.
            </p>
          )}
          <p className="mt-2 text-sm text-ink-secondary">
            Cancelled jobs in the last {s.repeatWindowDays} days: <span className="font-semibold text-ink">{standing.recentCancellations}</span>
            {s.repeatCount > 0 && ` (limit ${s.repeatCount})`}
          </p>
        </Card>
      </div>

      <Card>
        <h2 className="flex items-center gap-2 text-sm font-bold">
          <Gavel aria-hidden="true" className="h-4 w-4 text-brand-600" /> The rules
        </h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-ink-secondary">
          <li>Cancelling a job after the customer accepted your offer: {s.cancellationFee > 0 ? rupees(s.cancellationFee) : "recorded, no charge"}.</li>
          {s.repeatCount > 0 && (
            <li>
              {s.repeatCount} cancellations within {s.repeatWindowDays} days:{" "}
              {[s.repeatFee > 0 && `an extra ${rupees(s.repeatFee)}`, s.suspensionDays > 0 && `${s.suspensionDays}-day suspension`].filter(Boolean).join(" and ") || "a warning"}.
            </li>
          )}
          <li>Unpaid dues above {rupees(s.duesLimit)} stop your business from going online.</li>
          <li>Misuse or breaking platform rules can also lead to a penalty from the ProntoGo team.</li>
        </ul>
      </Card>

      {penalties.length === 0 ? (
        <EmptyState icon={CircleCheck} title="No penalties" text="Keep it that way: only accept jobs you can do, and keep customers informed." />
      ) : (
        <Card>
          <h2 className="text-sm font-bold">History</h2>
          <ul className="mt-1 divide-y divide-line">
            {penalties.map((p) => (
              <PenaltyItem key={p.id} p={p} />
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
