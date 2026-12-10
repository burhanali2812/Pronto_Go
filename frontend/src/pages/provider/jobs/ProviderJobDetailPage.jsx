import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import { ArrowLeft } from "lucide-react";
import { getProviderJob } from "../../../services/job.service.js";
import { useSocketEvent } from "../../../hooks/useSocketEvent.js";
import { apiFileUrl, getErrorMessage } from "../../../services/api.js";
import JobSummaryCard from "../../../components/JobSummaryCard.jsx";
import { InspectionFindings, JobPhotos, JobTimeline, PriceSummary } from "../../../components/job/JobParts.jsx";
import Card from "../../../components/ui/Card.jsx";
import Alert from "../../../components/ui/Alert.jsx";
import Spinner from "../../../components/ui/Spinner.jsx";

// View only: workers move the job, customers approve prices.
export default function ProviderJobDetailPage() {
  const { id } = useParams();
  const [job, setJob] = useState(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      setJob(await getProviderJob(id));
      setError("");
    } catch (e) {
      setError(getErrorMessage(e));
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);
  useSocketEvent("job:status_updated", (p) => p?.jobId === id && load(), { onReconnect: load });

  if (error) return <Alert type="error">{error}</Alert>;
  if (!job) {
    return (
      <div className="py-12 text-center text-brand-600">
        <Spinner label="Loading job…" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <Link to="/provider/jobs" className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-ink-secondary hover:text-ink">
        <ArrowLeft aria-hidden="true" className="h-4 w-4" /> Jobs
      </Link>
      <div>
        <h1 className="text-xl font-bold tracking-tight sm:text-2xl">{job.service?.name ?? job.category.name}</h1>
        <p className="text-sm text-ink-secondary">{job.category.name}</p>
      </div>
      {job.pendingRevision && (
        <Alert type="info" title="Waiting for the customer">
          Your worker sent a new price. Work starts only after the customer approves.
        </Alert>
      )}
      <JobSummaryCard job={job} preferredAt={job.preferredAt} audience="provider" showJobLink={false} />
      <PriceSummary job={job} />
      <InspectionFindings job={job} />
      <JobPhotos photos={job.photos} />
      <Card>
        <h2 className="font-semibold">Problem</h2>
        <p dir="auto" className="mt-2 text-sm whitespace-pre-line">{job.description}</p>
        {job.images.length > 0 && (
          <ul className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-5">
            {job.images.map((img) => (
              <li key={img.id}>
                <a href={apiFileUrl(img.url)} target="_blank" rel="noreferrer" className="block aspect-square overflow-hidden rounded-lg border border-line bg-slate-100">
                  <img src={apiFileUrl(img.url)} alt="Problem photo" loading="lazy" className="h-full w-full object-cover" />
                </a>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <JobTimeline history={job.history} />
    </div>
  );
}
