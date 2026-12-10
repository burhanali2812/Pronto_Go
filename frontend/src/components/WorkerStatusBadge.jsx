const STYLES = {
  AVAILABLE: "bg-emerald-50 text-teal",
  RESERVED: "bg-amber-50 text-amber-700",
  ASSIGNED: "bg-brand-50 text-brand-700",
  BUSY: "bg-brand-50 text-brand-700",
  OFFLINE: "bg-slate-100 text-ink-secondary",
};
const LABELS = { AVAILABLE: "Available", RESERVED: "Reserved", ASSIGNED: "Assigned", BUSY: "On a job", OFFLINE: "Off duty" };

export default function WorkerStatusBadge({ status, isActive = true }) {
  if (!isActive) return <span className="inline-flex items-center gap-1.5 rounded bg-red-50 px-2 py-1 text-[11px] leading-none font-semibold text-red-700">Deactivated</span>;
  return <span className={`inline-flex items-center gap-1.5 rounded px-2 py-1 text-[11px] leading-none font-semibold whitespace-nowrap before:h-[5px] before:w-[5px] before:rounded-full before:bg-current ${STYLES[status]}`}>{LABELS[status]}</span>;
}
