import { useEffect, useState } from "react";
import { Link } from "react-router";
import { ArrowLeft, ChevronRight, History } from "lucide-react";
import { listMyJobs } from "../../services/job.service.js";
import { getErrorMessage } from "../../services/api.js";
import { formatPrice } from "../../components/OfferCards.jsx";
import { JobStatusBadge } from "../../components/job/JobParts.jsx";
import Alert from "../../components/ui/Alert.jsx";
import Spinner from "../../components/ui/Spinner.jsx";
import CategoryIcon from "../../components/CategoryIcon.jsx";
import EmptyState from "../../components/ui/EmptyState.jsx";
import { serviceTitle } from "../../utils/requestServices.js";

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
      <Link to="/worker" className="inline-flex min-h-11 items-center gap-1 rounded-full bg-surface px-4 text-base font-semibold text-ink-secondary shadow-card ring-1 ring-line/70">
        <ArrowLeft aria-hidden="true" className="h-5 w-5" /> Home
      </Link>
      <div>
        <h1 className="text-[26px] font-extrabold tracking-tight">Past jobs</h1>
        <p className="mt-1 text-base text-ink-secondary">Jobs you have finished.</p>
      </div>
      <Alert type="error">{error}</Alert>
      {!jobs && !error && (
        <div className="py-8 text-center text-brand-600">
          <Spinner label="Loading…" />
        </div>
      )}
      {jobs?.length === 0 && <EmptyState icon={History} title="No finished jobs yet" text="Jobs you complete will be listed here." />}
      <ul className="space-y-3">
        {jobs?.map((job) => (
          <li key={job.id}>
            <Link to={`/worker/jobs/${job.id}`} className="flex items-center gap-4 rounded-3xl border border-line/70 bg-surface p-4 shadow-card transition-all hover:-translate-y-0.5 hover:shadow-lift">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-tone-lavender text-brand-600">
                <CategoryIcon name={job.category?.icon} className="h-6 w-6" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-lg font-semibold">{serviceTitle(job)}</span>
                <span className="mt-1 block">
                  <JobStatusBadge status={job.status} paid={Boolean(job.paidAt)} />
                </span>
                <span className="mt-1.5 block text-base text-ink-secondary">{job.customer.fullName}</span>
                <span className="mt-0.5 block text-sm text-ink-muted">
                  {new Date(job.paidAt ?? job.createdAt).toLocaleDateString(undefined, { dateStyle: "medium" })}
                  {job.amountPaid != null && ` · ${formatPrice(job.amountPaid)} collected`}
                </span>
              </span>
              <ChevronRight aria-hidden="true" className="h-6 w-6 shrink-0 text-ink-muted" />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
