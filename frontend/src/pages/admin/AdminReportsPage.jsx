import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import { ChevronRight, Flag } from "lucide-react";
import { listReports } from "../../services/admin.service.js";
import { getErrorMessage } from "../../services/api.js";
import PageHeader from "../../components/ui/PageHeader.jsx";
import Alert from "../../components/ui/Alert.jsx";
import Segmented from "../../components/ui/Segmented.jsx";
import EmptyState from "../../components/ui/EmptyState.jsx";
import { ListSkeleton } from "../../components/ui/PageSkeleton.jsx";

export const REPORT_STATUS = {
  OPEN: { label: "Needs review", cls: "badge-red" },
  RESOLVED: { label: "Action taken", cls: "badge-green" },
  DISMISSED: { label: "Dismissed", cls: "badge-gray" },
};

export default function AdminReportsPage() {
  const [status, setStatus] = useState("OPEN");
  const [reports, setReports] = useState(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setError("");
    try {
      setReports(await listReports(status ? { status } : {}));
    } catch (e) {
      setError(getErrorMessage(e));
      setReports([]);
    }
  }, [status]);
  useEffect(() => {
    setReports(null);
    load();
  }, [load]);

  return (
    <div className="max-w-5xl">
      <PageHeader
        icon={Flag}
        title="Reports"
        subtitle="Problems customers reported about a business or its worker."
        actions={
          <Segmented
            label="Show"
            value={status}
            onChange={setStatus}
            options={[
              { value: "OPEN", label: "Open" },
              { value: "RESOLVED", label: "Resolved" },
              { value: "DISMISSED", label: "Dismissed" },
              { value: "", label: "All" },
            ]}
          />
        }
      />
      <Alert type="error" className="mb-4">{error}</Alert>
      {reports === null && <ListSkeleton label="Loading reports…" />}
      {reports?.length === 0 && <EmptyState icon={Flag} title="No reports" text={status === "OPEN" ? "Nothing needs your review right now." : "No reports with this status."} />}
      {reports?.length > 0 && (
        <ul className="space-y-3">
          {reports.map((r) => (
            <li key={r.id}>
              <Link to={`/admin/reports/${r.id}`} className="flex items-center gap-3 rounded-3xl border border-line/70 bg-surface p-4 shadow-card transition-colors hover:border-brand-200">
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">{r.reasonLabel}</span>
                    <span className={`badge ${REPORT_STATUS[r.status].cls}`}>{REPORT_STATUS[r.status].label}</span>
                  </span>
                  <span className="mt-0.5 block truncate text-sm text-ink-secondary">
                    {r.customer.fullName} → {r.provider.businessName} · worker {r.job.workerName}
                  </span>
                  <span className="block text-xs text-ink-muted">{new Date(r.createdAt).toLocaleString("en-PK", { dateStyle: "medium", timeStyle: "short" })}</span>
                </span>
                <ChevronRight aria-hidden="true" className="h-5 w-5 shrink-0 text-ink-muted" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
