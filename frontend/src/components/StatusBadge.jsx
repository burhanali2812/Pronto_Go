const STYLES = {
  NOT_SUBMITTED: "bg-slate-100 text-ink-secondary",
  PENDING: "bg-amber-50 text-amber-700",
  APPROVED: "bg-emerald-50 text-teal",
  REJECTED: "bg-red-50 text-red-700",
};
const LABELS = { NOT_SUBMITTED: "Not submitted", PENDING: "Needs review", APPROVED: "Approved", REJECTED: "Rejected" };

export default function StatusBadge({ status, auto }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded px-2 py-1 text-[11px] leading-none font-semibold whitespace-nowrap before:h-[5px] before:w-[5px] before:rounded-full before:bg-current ${STYLES[status]}`}>
      {LABELS[status]}
      {status === "APPROVED" && auto ? " (auto)" : ""}
    </span>
  );
}
