const STATUS = {
  SUBMITTED: { label: "Submitted", cls: "bg-brand-50 text-brand-700" },
  SEARCHING: { label: "Finding providers", cls: "bg-amber-50 text-amber-700" },
  NO_RESPONSE: { label: "No response yet", cls: "bg-slate-100 text-ink-secondary" },
  ACCEPTED: { label: "Provider assigned", cls: "bg-emerald-50 text-teal" },
  COMPLETED: { label: "Completed", cls: "bg-emerald-50 text-teal" },
  CANCELLED: { label: "Cancelled", cls: "bg-red-50 text-red-700" },
};

export default function RequestStatusBadge({ status }) {
  const s = STATUS[status] ?? STATUS.SUBMITTED;
  return <span className={`inline-flex items-center gap-1.5 rounded px-2 py-1 text-[11px] leading-none font-semibold whitespace-nowrap before:h-[5px] before:w-[5px] before:rounded-full before:bg-current ${s.cls}`}>{s.label}</span>;
}
