import { Link } from "react-router";
import { RotateCcw } from "lucide-react";

// Opens the new-request form filled in from a past request. `small` is for list rows.
export default function SendAgainLink({ requestId, small = false }) {
  const size = small ? "border border-line bg-surface px-4 text-brand-600 hover:border-brand-200 hover:bg-brand-50" : "bg-brand-600 px-5 text-white shadow-brand hover:bg-brand-700 dark:hover:bg-brand-500";
  return (
    <Link to={`/app/request/new?from=${requestId}`} className={`inline-flex min-h-11 items-center gap-2 rounded-full text-sm font-semibold transition-colors ${size}`}>
      <RotateCcw aria-hidden="true" className="h-4 w-4" /> Send again
    </Link>
  );
}
