import { useEffect, useState } from "react";
import { Link } from "react-router";
import { ArrowLeft } from "lucide-react";
import { listMyJobs } from "../../services/job.service.js";
import { getErrorMessage } from "../../services/api.js";
import { formatPrice } from "../../components/OfferCards.jsx";
import { JobStatusBadge } from "../../components/job/JobParts.jsx";
import Alert from "../../components/ui/Alert.jsx";
import Spinner from "../../components/ui/Spinner.jsx";

export default function WorkerPastJobsPage() {
  const [jobs, setJobs] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    listMyJobs("past")
      .then(setJobs)
      .catch((e) => setError(getErrorMessage(e)));
  }, []);

  return (
    <div className="mx-auto max-w-lg space-y-5">
      <Link to="/worker" className="inline-flex min-h-11 items-center gap-1 text-base font-medium text-ink-secondary">
        <ArrowLeft aria-hidden="true" className="h-5 w-5" /> Home
      </Link>
      <h1 className="text-2xl font-bold">Past jobs</h1>
      <Alert type="error">{error}</Alert>
      {!jobs && !error && (
        <div className="py-8 text-center text-brand-600">
          <Spinner label="Loading…" />
        </div>
      )}
      {jobs?.length === 0 && <p className="rounded-2xl border border-line bg-white p-6 text-center text-base text-ink-secondary">No finished jobs yet.</p>}
      <ul className="space-y-3">
        {jobs?.map((job) => (
          <li key={job.id}>
            <Link to={`/worker/jobs/${job.id}`} className="block rounded-2xl border border-line bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-lg font-semibold">{job.service?.name ?? job.category.name}</span>
                <JobStatusBadge status={job.status} paid={Boolean(job.paidAt)} />
              </div>
              <p className="mt-1 text-base text-ink-secondary">{job.customer.fullName}</p>
              <p className="mt-1 text-sm text-ink-muted">
                {new Date(job.paidAt ?? job.createdAt).toLocaleDateString(undefined, { dateStyle: "medium" })}
                {job.amountPaid != null && ` · ${formatPrice(job.amountPaid)} collected`}
              </p>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
