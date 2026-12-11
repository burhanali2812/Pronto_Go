const STYLES = {
  NOT_SUBMITTED: "badge-gray",
  PENDING: "badge-peach",
  APPROVED: "badge-green",
  REJECTED: "badge-red",
};
const LABELS = { NOT_SUBMITTED: "Not submitted", PENDING: "Needs review", APPROVED: "Approved", REJECTED: "Rejected" };

export default function StatusBadge({ status, auto }) {
  return (
    <span className={`badge ${STYLES[status]}`}>
      {LABELS[status]}
      {status === "APPROVED" && auto ? " (auto)" : ""}
    </span>
  );
}
