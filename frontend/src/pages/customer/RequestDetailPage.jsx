import { Suspense, lazy, useCallback, useEffect, useState } from "react";
import { useLocation, useParams } from "react-router";
import { CalendarClock, Clock, Flag, MapPin, Radar, Timer } from "lucide-react";
import { acceptOffer, cancelRequest, expandRequest, getRequest, rejectOffer, reportJob } from "../../services/request.service.js";
import ReportProblemDialog from "../../components/job/ReportProblemDialog.jsx";
import CancelRequestDialog from "../../components/CancelRequestDialog.jsx";
import { CancellationNotice } from "../../components/job/CancelJobDialog.jsx";
import OfferCards from "../../components/OfferCards.jsx";
import JobSummaryCard from "../../components/JobSummaryCard.jsx";
import PriceApprovalCard from "../../components/job/PriceApprovalCard.jsx";
import { InspectionFindings, JobPhotos, JobTimeline, PriceSummary } from "../../components/job/JobParts.jsx";
import { decidePrice } from "../../services/job.service.js";
import { useRequestUpdates } from "../../hooks/useRequestUpdates.js";
import { useSocketEvent } from "../../hooks/useSocketEvent.js";
import RequestActivity from "../../components/RequestActivity.jsx";
import { apiFileUrl, getErrorMessage } from "../../services/api.js";
import Card from "../../components/ui/Card.jsx";
import Alert from "../../components/ui/Alert.jsx";
import Button from "../../components/ui/Button.jsx";
import Spinner from "../../components/ui/Spinner.jsx";
import CategoryIcon from "../../components/CategoryIcon.jsx";
import RequestStatusBadge from "../../components/RequestStatusBadge.jsx";
import SendAgainLink from "../../components/SendAgainLink.jsx";
import PageHeader from "../../components/ui/PageHeader.jsx";
import { serviceTitle, serviceNames } from "../../utils/requestServices.js";

// Map code loads only when there is a worker to track.
const WorkerTrackingMap = lazy(() => import("../../components/map/WorkerTrackingMap.jsx"));

export default function RequestDetailPage() {
  const { id } = useParams();
  const location = useLocation();
  const [state, setState] = useState({ status: "loading", request: null, error: "" });
  const [cancelling, setCancelling] = useState(false);
  const [askCancel, setAskCancel] = useState(false);
  const [cancelError, setCancelError] = useState("");
  const [reportOpen, setReportOpen] = useState(false);
  const [actionError, setActionError] = useState("");
  const [workerPosition, setWorkerPosition] = useState(null);

  const load = useCallback(async () => {
    try {
      setState({ status: "ready", request: await getRequest(id), error: "" });
    } catch (error) {
      // A failed background refresh keeps the last loaded request on screen.
      setState((s) => (s.status === "ready" ? s : { status: "error", request: null, error: getErrorMessage(error) }));
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  // Live activity, job steps, price changes and cancellations.
  useRequestUpdates(load, id);
  // Kept here and not in the map: the first position can arrive while the map is still loading.
  useSocketEvent("job:worker_location", (p) => p?.requestId === id && setWorkerPosition(p));

  async function handleDecidePrice(approve) {
    try {
      setState({ status: "ready", request: await decidePrice(id, approve), error: "" });
    } catch (error) {
      load();
      throw new Error(getErrorMessage(error));
    }
  }

  async function handleAccept(offer) {
    try {
      setState({ status: "ready", request: await acceptOffer(id, offer.id), error: "" });
    } catch (error) {
      load();
      throw new Error(getErrorMessage(error));
    }
  }

  async function handleReject(offer) {
    if (!window.confirm(`Reject the offer from ${offer.provider.businessName}?`)) return;
    try {
      setState({ status: "ready", request: await rejectOffer(id, offer.id), error: "" });
    } catch (error) {
      load();
      throw new Error(getErrorMessage(error));
    }
  }

  async function handleExpand(radiusKm) {
    try {
      setState({ status: "ready", request: await expandRequest(id, radiusKm), error: "" });
    } catch (error) {
      throw new Error(getErrorMessage(error));
    }
  }

  async function handleCancel(note) {
    setCancelling(true);
    setCancelError("");
    try {
      setState({ status: "ready", request: await cancelRequest(id, note), error: "" });
      setAskCancel(false);
    } catch (error) {
      setCancelError(getErrorMessage(error));
    } finally {
      setCancelling(false);
    }
  }

  if (state.status === "loading") {
    return (
      <div className="py-12 text-center text-brand-600">
        <Spinner label="Loading request…" />
      </div>
    );
  }
  if (state.status === "error") return <Alert type="error">{state.error}</Alert>;

  const r = state.request;
  const canCancel = Boolean(r.canCancel); // before acceptance, or until the worker sets off
  const jobAssigned = r.status === "ACCEPTED";
  const isPast = ["NO_RESPONSE", "COMPLETED", "CANCELLED"].includes(r.status);

  const details = [
    { icon: MapPin, label: "Location", value: [r.location.addressLine, r.location.city].filter(Boolean).join(", ") },
    { icon: Clock, label: "When", value: r.preferredTime === "ASAP" ? "As soon as possible" : new Date(r.preferredAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) },
    { icon: Radar, label: "Search area", value: `${r.radiusKm} km around you` },
    { icon: Timer, label: "Response window", value: `${r.responseWindowMinutes} minutes for providers` },
    { icon: CalendarClock, label: "Sent", value: new Date(r.createdAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) },
  ];

  return (
    <div className="max-w-6xl">
      <PageHeader
        back={{ to: "/app/requests", label: "My requests" }}
        icon={() => <CategoryIcon name={r.category.icon} className="h-6 w-6" />}
        title={serviceTitle(r)}
        badge={<RequestStatusBadge status={r.status} />}
        subtitle={serviceNames(r)}
        actions={
          <>
            {canCancel && (
              <Button variant="secondary" onClick={() => (setCancelError(""), setAskCancel(true))}>
                {jobAssigned ? "Cancel job" : "Cancel request"}
              </Button>
            )}
            {isPast && !r.job?.cancellation && <SendAgainLink requestId={r.id} />}
          </>
        }
      />

      {location.state?.justCreated && (
        <Alert type="success" title="Request sent" className="mb-5">
          We are sending your request to available providers near you.
        </Alert>
      )}
      <Alert type="error" className="mb-5">
        {actionError}
      </Alert>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-5">
          {r.job?.pendingRevision && <PriceApprovalCard job={r.job} onDecide={handleDecidePrice} />}
          {r.job?.status === "ON_THE_WAY" && (
            <Suspense fallback={<div className="h-80 animate-pulse rounded-3xl bg-line/40" aria-label="Loading map" />}>
              <WorkerTrackingMap job={r.job} home={r.location} live={workerPosition?.jobId === r.job.id ? workerPosition : null} />
            </Suspense>
          )}
          {r.job?.cancellation && (
            <div className="space-y-3">
              <CancellationNotice cancellation={r.job.cancellation} audience="customer" />
              <SendAgainLink requestId={r.id} />
            </div>
          )}
          {r.job && <JobSummaryCard job={r.job} preferredAt={r.preferredAt} audience="customer" />}
          {r.job && (
            <>
              <PriceSummary job={r.job} />
              <InspectionFindings job={r.job} />
              <JobPhotos photos={r.job.photos} />
              <JobTimeline history={r.job.history} />
              {(r.job.report || r.job.canReport) && (
                <Card>
                  {r.job.report ? (
                    <p className="flex items-start gap-2 text-sm">
                      <Flag aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
                      <span>
                        You reported: <span className="font-semibold">{r.job.report.reasonLabel}</span>.{" "}
                        {r.job.report.status === "OPEN" ? "Our team is reviewing it." : "Our team has reviewed it."}
                      </span>
                    </p>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <p className="text-sm text-ink-secondary">Something went wrong with this job?</p>
                      <Button variant="secondary" onClick={() => setReportOpen(true)}>
                        <Flag aria-hidden="true" className="h-4 w-4" /> Report a problem
                      </Button>
                    </div>
                  )}
                </Card>
              )}
            </>
          )}
          <OfferCards request={r} onAccept={handleAccept} onReject={handleReject} />
          <RequestActivity key={`${r.round}-${r.status}`} request={r} onExpand={handleExpand} />
        </div>

        <aside className="space-y-5 xl:sticky xl:top-24">
          <Card>
            <h2 className="text-sm font-bold">Your problem</h2>
            <p dir="auto" className="mt-2 text-sm leading-relaxed whitespace-pre-line text-ink-secondary">
              {r.description}
            </p>
            {r.images.length > 0 && (
              <ul className="mt-4 grid grid-cols-3 gap-2">
                {r.images.map((img) => (
                  <li key={img.id}>
                    <a href={apiFileUrl(img.url)} target="_blank" rel="noreferrer" className="block aspect-square overflow-hidden rounded-2xl border border-line/70 bg-page">
                      <img src={apiFileUrl(img.url)} alt="Problem photo" loading="lazy" className="h-full w-full object-cover" />
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <h2 className="text-sm font-bold">Request details</h2>
            <dl className="mt-3 divide-y divide-line">
              {details.map(({ icon: Icon, label, value }) => (
                <div key={label} className="flex gap-3 py-3 first:pt-1 last:pb-0">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-2xl bg-page text-ink-muted ring-1 ring-line">
                    <Icon aria-hidden="true" className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <dt className="text-[11px] font-medium text-ink-muted">{label}</dt>
                    <dd className="text-sm font-medium break-words">{value}</dd>
                  </div>
                </div>
              ))}
            </dl>
          </Card>
        </aside>
      </div>
      <ReportProblemDialog
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        onReport={async (body) => {
          await reportJob(id, body);
          await load();
        }}
      />
      {askCancel && (
        <CancelRequestDialog open onClose={() => setAskCancel(false)} onConfirm={handleCancel} busy={cancelling} error={cancelError} jobAssigned={jobAssigned} />
      )}
    </div>
  );
}
