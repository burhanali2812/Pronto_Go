import { useCallback, useEffect, useState } from "react";
import { useParams } from "react-router";
import { getProviderJob } from "../../../services/job.service.js";
import { cancelProviderJob, getMyPenalties } from "../../../services/provider.service.js";
import CancelJobDialog, { CancellationNotice } from "../../../components/job/CancelJobDialog.jsx";
import Button from "../../../components/ui/Button.jsx";
import { useSocketEvent } from "../../../hooks/useSocketEvent.js";
import { apiFileUrl, getErrorMessage } from "../../../services/api.js";
import JobSummaryCard from "../../../components/JobSummaryCard.jsx";
import { InspectionFindings, JobPhotos, JobStatusBadge, JobTimeline, PriceSummary } from "../../../components/job/JobParts.jsx";
import Card from "../../../components/ui/Card.jsx";
import Alert from "../../../components/ui/Alert.jsx";
import Spinner from "../../../components/ui/Spinner.jsx";
import PageHeader from "../../../components/ui/PageHeader.jsx";
import CategoryIcon from "../../../components/CategoryIcon.jsx";
import { serviceTitle, serviceNames } from "../../../utils/requestServices.js";

// View only: workers move the job, customers approve prices.
export default function ProviderJobDetailPage() {
  const { id } = useParams();
  const [job, setJob] = useState(null);
  const [error, setError] = useState("");
  const [cancelOpen, setCancelOpen] = useState(false);
  const [fee, setFee] = useState(null);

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

  function openCancel() {
    setCancelOpen(true);
    // Show the real charge from the admin's rules (best effort).
    getMyPenalties()
      .then(({ standing }) => setFee(standing.settings.cancellationFee))
      .catch(() => {});
  }

  if (error) return <Alert type="error">{error}</Alert>;
  if (!job) {
    return (
      <div className="py-12 text-center text-brand-600">
        <Spinner label="Loading job…" />
      </div>
    );
  }

  return (
    <div className="max-w-6xl">
      <PageHeader
        back={{ to: "/provider/jobs", label: "Jobs" }}
        icon={() => <CategoryIcon name={job.category.icon} className="h-6 w-6" />}
        title={serviceTitle(job)}
        badge={<JobStatusBadge status={job.status} />}
        subtitle={`${serviceNames(job)} · view only — your worker updates each step`}
      />
      <CancellationNotice cancellation={job.cancellation} audience="provider" className="mb-5" />
      {job.pendingRevision && (
        <Alert type="info" title="Waiting for the customer" className="mb-5">
          Your worker sent a new price. Work starts only after the customer approves.
        </Alert>
      )}
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-5">
          <JobSummaryCard job={job} preferredAt={job.preferredAt} audience="provider" showJobLink={false} />
          <PriceSummary job={job} />
          <InspectionFindings job={job} />
          <JobPhotos photos={job.photos} />
        </div>
        <aside className="space-y-5">
          <Card>
            <h2 className="text-sm font-bold">Customer’s problem</h2>
            <p dir="auto" className="mt-2 text-sm leading-relaxed whitespace-pre-line text-ink-secondary">
              {job.description}
            </p>
            {job.images.length > 0 && (
              <ul className="mt-4 grid grid-cols-3 gap-2">
                {job.images.map((img) => (
                  <li key={img.id}>
                    <a href={apiFileUrl(img.url)} target="_blank" rel="noreferrer" className="block aspect-square overflow-hidden rounded-2xl border border-line/70 bg-page">
                      <img src={apiFileUrl(img.url)} alt="Problem photo" loading="lazy" className="h-full w-full object-cover" />
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          {job.canCancel && (
            <Card>
              <h2 className="text-sm font-bold">Can't do this job?</h2>
              <p className="mt-1 text-sm text-ink-secondary">You can cancel until work starts. A penalty is added to your dues.</p>
              <Button variant="secondary" onClick={openCancel} className="mt-3 w-full text-red-700">
                Cancel job
              </Button>
            </Card>
          )}
          <JobTimeline history={job.history} />
        </aside>
      </div>
      <CancelJobDialog
        open={cancelOpen}
        onClose={() => setCancelOpen(false)}
        feeText={fee == null ? null : fee > 0 ? `Cancelling adds Rs ${fee.toLocaleString("en-PK")} to your dues.` : "Cancelling is recorded against your business."}
        onCancel={async (body) => setJob(await cancelProviderJob(id, body))}
      />
    </div>
  );
}
