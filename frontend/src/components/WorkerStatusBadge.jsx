const STYLES = {
  AVAILABLE: "badge-lime",
  RESERVED: "badge-peach",
  ASSIGNED: "badge-lilac",
  BUSY: "badge-sky",
  OFFLINE: "badge-gray",
};
const LABELS = { AVAILABLE: "Available", RESERVED: "Reserved", ASSIGNED: "Assigned", BUSY: "On a job", OFFLINE: "Off duty" };

export default function WorkerStatusBadge({ status, isActive = true }) {
  if (!isActive) return <span className="badge badge-red">Deactivated</span>;
  return <span className={`badge ${STYLES[status]}`}>{LABELS[status]}</span>;
}
