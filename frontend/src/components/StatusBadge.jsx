const STYLES = {
  NOT_SUBMITTED: "bg-slate-100 text-ink-secondary",
  PENDING: "bg-amber-50 text-amber-700",
  APPROVED: "bg-emerald-50 text-teal",
  REJECTED: "bg-red-50 text-red-700",
};
const LABELS = { NOT_SUBMITTED: "Not submitted", PENDING: "Needs review", APPROVED: "Approved", REJECTED: "Rejected" };

export default function StatusBadge({ status, auto }) {
  return (
    <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${STYLES[status]}`}>
      {LABELS[status]}
      {status === "APPROVED" && auto ? " (auto)" : ""}
    </span>
  );
}
