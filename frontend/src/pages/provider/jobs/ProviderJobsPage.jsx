import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import { BriefcaseBusiness, ChevronRight, HardHat, MapPin, User } from "lucide-react";
import { listProviderJobs } from "../../../services/job.service.js";
import { useSocketEvent } from "../../../hooks/useSocketEvent.js";
import { getErrorMessage } from "../../../services/api.js";
import { formatPrice } from "../../../components/OfferCards.jsx";
import { JobStatusBadge } from "../../../components/job/JobParts.jsx";
import CategoryIcon from "../../../components/CategoryIcon.jsx";
import Alert from "../../../components/ui/Alert.jsx";
import PageHeader from "../../../components/ui/PageHeader.jsx";
import EmptyState from "../../../components/ui/EmptyState.jsx";
import Segmented from "../../../components/ui/Segmented.jsx";
import { ListSkeleton } from "../../../components/ui/PageSkeleton.jsx";
import { peek } from "../../../utils/cache.js";
import { serviceTitle } from "../../../utils/requestServices.js";

const TONES = ["bg-tone-blue", "bg-tone-mint", "bg-tone-peach", "bg-tone-yellow", "bg-tone-lavender"];

export default function ProviderJobsPage() {
  const [scope, setScope] = useState("active");
  const [jobs, setJobs] = useState(() => peek("provider-jobs:active") ?? null);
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
    setJobs(peek(`provider-jobs:${scope}`) ?? null); // cached tab shows at once, then refreshes
    load();
  }, [load]);
  useSocketEvent("job:status_updated", load, { onReconnect: load });
  useSocketEvent("offer:accepted", load);

  return (
    <div className="max-w-5xl">
      <PageHeader icon={BriefcaseBusiness}
        title="Jobs" subtitle="Your workers update each step. Customers approve any new price." />

      <Segmented
        label="Show jobs"
        className="mb-4"
        value={scope}
        onChange={setScope}
        options={[
          { value: "active", label: "Active" },
          { value: "past", label: "Past" },
        ]}
      />

      <Alert type="error">{error}</Alert>
      {!jobs && !error && (
          <ListSkeleton label="Loading jobs…" />
)}
      {jobs?.length === 0 && (
        <EmptyState
          icon={BriefcaseBusiness}
          title={scope === "active" ? "No active jobs" : "No finished jobs yet"}
          text={scope === "active" ? "When a customer accepts one of your offers, the job appears here." : "Completed and closed jobs are kept here for your records."}
          action={
            scope === "active" && (
              <Link to="/provider/requests" className="inline-flex min-h-11 items-center rounded-full bg-brand-600 px-5 shadow-brand transition-all hover:-translate-y-px text-sm font-semibold text-white hover:bg-brand-700 dark:hover:bg-brand-500">
                See incoming requests
              </Link>
            )
          }
        />
      )}
      {jobs?.length > 0 && (
        <ul className="overflow-hidden rounded-3xl border border-line/70 bg-surface shadow-card stagger">
          {jobs.map((job, i) => (
            <li key={job.id} className="border-b border-line last:border-b-0">
              <Link to={`/provider/jobs/${job.id}`} className="flex items-center gap-4 px-4 py-4 transition-colors hover:bg-page sm:px-5">
                <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl text-brand-600 ${TONES[i % TONES.length]}`}>
                  <CategoryIcon name={job.category?.icon} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate font-semibold">{serviceTitle(job)}</p>
                    <JobStatusBadge status={job.status} paid={Boolean(job.paidAt)} />
                  </div>
                  <p className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-muted">
                    <span className="inline-flex items-center gap-1">
                      <User aria-hidden="true" className="h-3.5 w-3.5" /> {job.customer.fullName}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <HardHat aria-hidden="true" className="h-3.5 w-3.5" /> {job.worker.fullName}
                    </span>
                    <span className="inline-flex min-w-0 items-center gap-1">
                      <MapPin aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{[job.location.addressLine, job.location.city].filter(Boolean).join(", ")}</span>
                    </span>
                  </p>
                </div>
                <span className="hidden shrink-0 text-right sm:block">
                  <span className="block text-[11px] text-ink-muted">{job.amountPaid != null ? "Paid" : "Agreed"}</span>
                  <span className="font-semibold">{formatPrice(job.amountPaid ?? job.agreedPrice)}</span>
                </span>
                <ChevronRight aria-hidden="true" className="h-5 w-5 shrink-0 text-ink-muted" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
