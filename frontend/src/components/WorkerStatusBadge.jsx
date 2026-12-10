const STYLES = {
  AVAILABLE: "bg-emerald-50 text-teal",
  RESERVED: "bg-amber-50 text-amber-700",
  ASSIGNED: "bg-brand-50 text-brand-700",
  BUSY: "bg-brand-50 text-brand-700",
  OFFLINE: "bg-slate-100 text-ink-secondary",
};
const LABELS = { AVAILABLE: "Available", RESERVED: "Reserved", ASSIGNED: "Assigned", BUSY: "On a job", OFFLINE: "Off duty" };

export default function WorkerStatusBadge({ status, isActive = true }) {
  if (!isActive) return <span className="inline-flex rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-medium text-red-700">Deactivated</span>;
  return <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${STYLES[status]}`}>{LABELS[status]}</span>;
}
