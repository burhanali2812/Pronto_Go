import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import { ChevronRight, HardHat, MapPin } from "lucide-react";
import { listProviderJobs } from "../../../services/job.service.js";
import { useSocketEvent } from "../../../hooks/useSocketEvent.js";
import { getErrorMessage } from "../../../services/api.js";
import { formatPrice } from "../../../components/OfferCards.jsx";
import { JobStatusBadge } from "../../../components/job/JobParts.jsx";
import ChoiceChips from "../../../components/ChoiceChips.jsx";
import Alert from "../../../components/ui/Alert.jsx";
import Spinner from "../../../components/ui/Spinner.jsx";

export default function ProviderJobsPage() {
  const [scope, setScope] = useState("active");
  const [jobs, setJobs] = useState(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      setJobs(await listProviderJobs(scope));
      setError("");
    } catch (e) {
      setError(getErrorMessage(e));
    }
  }, [scope]);

  useEffect(() => {
    setJobs(null);
    load();
  }, [load]);
  useSocketEvent("job:status_updated", load, { onReconnect: load });
  useSocketEvent("offer:accepted", load);

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <h1 className="text-xl font-bold tracking-tight sm:text-2xl">Jobs</h1>
        <p className="text-sm text-ink-secondary">Your workers update each step. Customers approve any new price.</p>
      </div>
      <ChoiceChips
        label="Show"
        options={[
          { value: "active", label: "Active" },
          { value: "past", label: "Past" },
        ]}
        value={scope}
        onChange={setScope}
      />
      <Alert type="error">{error}</Alert>
      {!jobs && !error && (
        <div className="py-8 text-center text-brand-600">
          <Spinner label="Loading jobs…" />
        </div>
      )}
      {jobs?.length === 0 && (
        <p className="rounded-xl border border-line bg-white p-6 text-center text-sm text-ink-secondary">
          {scope === "active" ? "No active jobs. Accepted offers appear here." : "No finished jobs yet."}
        </p>
      )}
      <ul className="space-y-3">
        {jobs?.map((job) => (
          <li key={job.id}>
            <Link to={`/provider/jobs/${job.id}`} className="block rounded-xl border border-line bg-white p-4 shadow-sm hover:border-slate-300">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold">{job.service?.name ?? job.category.name}</span>
                <span className="flex items-center gap-2">
                  <JobStatusBadge status={job.status} paid={Boolean(job.paidAt)} />
                  <ChevronRight aria-hidden="true" className="h-4 w-4 text-ink-muted" />
                </span>
              </div>
              <p className="mt-2 flex items-start gap-2 text-sm text-ink-secondary">
                <MapPin aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
                <span className="min-w-0 break-words">
                  {job.customer.fullName} · {[job.location.addressLine, job.location.city].filter(Boolean).join(", ")}
                </span>
              </p>
              <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink-secondary">
                <span className="flex items-center gap-2">
                  <HardHat aria-hidden="true" className="h-4 w-4" /> {job.worker.fullName}
                </span>
                <span className="font-medium text-ink">{formatPrice(job.amountPaid ?? job.agreedPrice)}</span>
              </p>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
