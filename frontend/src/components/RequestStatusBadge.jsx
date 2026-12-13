const STATUS = {
  SUBMITTED: { label: "Submitted", cls: "badge-lilac" },
  SEARCHING: { label: "Finding providers", cls: "badge-sky" },
  NO_RESPONSE: { label: "Expired", cls: "badge-gray" }, // response time ended without an accepted offer
  ACCEPTED: { label: "Provider assigned", cls: "badge-lime" },
  COMPLETED: { label: "Completed", cls: "badge-green" },
  CANCELLED: { label: "Cancelled", cls: "badge-red" },
};

export default function RequestStatusBadge({ status }) {
  const s = STATUS[status] ?? STATUS.SUBMITTED;
  return <span className={`badge ${s.cls}`}>{s.label}</span>;
}
