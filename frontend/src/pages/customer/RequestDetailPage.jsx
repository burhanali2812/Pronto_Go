import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router";
import { ArrowLeft, Clock, MapPin, Radar, Timer } from "lucide-react";
import { acceptOffer, cancelRequest, expandRequest, getRequest, rejectOffer } from "../../services/request.service.js";
import OfferCards from "../../components/OfferCards.jsx";
import JobSummaryCard from "../../components/JobSummaryCard.jsx";
import PriceApprovalCard from "../../components/job/PriceApprovalCard.jsx";
import { InspectionFindings, JobPhotos, JobTimeline, PriceSummary } from "../../components/job/JobParts.jsx";
import { decidePrice } from "../../services/job.service.js";
import { useSocketEvent } from "../../hooks/useSocketEvent.js";
import RequestActivity from "../../components/RequestActivity.jsx";
import { apiFileUrl, getErrorMessage } from "../../services/api.js";
import Card from "../../components/ui/Card.jsx";
import Alert from "../../components/ui/Alert.jsx";
import Button from "../../components/ui/Button.jsx";
import Spinner from "../../components/ui/Spinner.jsx";
import CategoryIcon from "../../components/CategoryIcon.jsx";
import RequestStatusBadge from "../../components/RequestStatusBadge.jsx";

export default function RequestDetailPage() {
  const { id } = useParams();
  const location = useLocation();
  const [state, setState] = useState({ status: "loading", request: null, error: "" });
  const [cancelling, setCancelling] = useState(false);
  const [actionError, setActionError] = useState("");

  const load = useCallback(async () => {
    try {
      setState({ status: "ready", request: await getRequest(id), error: "" });
    } catch (error) {
      setState({ status: "error", request: null, error: getErrorMessage(error) });
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  // Live activity: reload when the server says this request changed (or after a reconnect).
  useSocketEvent("request:updated", (payload) => payload?.requestId === id && load(), { onReconnect: load });
  // Job steps and price changes from the worker.
  useSocketEvent("job:status_updated", (payload) => payload?.requestId === id && load());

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

  async function handleCancel() {
    if (!window.confirm("Cancel this request?")) return;
    setCancelling(true);
    setActionError("");
    try {
      setState({ status: "ready", request: await cancelRequest(id), error: "" });
    } catch (error) {
      setActionError(getErrorMessage(error));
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
  const canCancel = r.status === "SUBMITTED" || r.status === "SEARCHING";

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <Link to="/app/requests" className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-ink-secondary hover:text-ink">
        <ArrowLeft aria-hidden="true" className="h-4 w-4" /> My requests
      </Link>

      {location.state?.justCreated && (
        <Alert type="success" title="Request sent">
          We are sending your request to available providers near you.
        </Alert>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <span className="grid h-11 w-11 place-items-center rounded-xl bg-brand-50 text-brand-600">
          <CategoryIcon name={r.category.icon} />
        </span>
        <div className="min-w-0">
          <h1 className="text-xl font-bold tracking-tight sm:text-2xl">{r.service?.name ?? r.category.name}</h1>
          <p className="text-sm text-ink-secondary">{r.category.name}</p>
        </div>
        <RequestStatusBadge status={r.status} />
      </div>

      {r.job?.pendingRevision && <PriceApprovalCard job={r.job} onDecide={handleDecidePrice} />}
      {r.job && <JobSummaryCard job={r.job} preferredAt={r.preferredAt} audience="customer" />}
      {r.job && (
        <>
          <PriceSummary job={r.job} />
          <InspectionFindings job={r.job} />
          <JobPhotos photos={r.job.photos} />
          <JobTimeline history={r.job.history} />
        </>
      )}
      <OfferCards request={r} onAccept={handleAccept} onReject={handleReject} />
      <RequestActivity key={`${r.round}-${r.status}`} request={r} onExpand={handleExpand} />

      <Card>
        <h2 className="font-semibold">Problem</h2>
        <p dir="auto" className="mt-2 text-sm whitespace-pre-line">{r.description}</p>
        {r.images.length > 0 && (
          <ul className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-5">
            {r.images.map((img) => (
              <li key={img.id}>
                <a href={apiFileUrl(img.url)} target="_blank" rel="noreferrer" className="block aspect-square overflow-hidden rounded-lg border border-line bg-slate-100">
                  <img src={apiFileUrl(img.url)} alt="Problem photo" loading="lazy" className="h-full w-full object-cover" />
                </a>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card>
        <ul className="space-y-3 text-sm">
          <li className="flex gap-3">
            <MapPin aria-hidden="true" className="h-5 w-5 shrink-0 text-ink-muted" />
            <span>{[r.location.addressLine, r.location.city].filter(Boolean).join(", ")}</span>
          </li>
          <li className="flex gap-3">
            <Radar aria-hidden="true" className="h-5 w-5 shrink-0 text-ink-muted" />
            <span>Search area {r.radiusKm} km</span>
          </li>
          <li className="flex gap-3">
            <Timer aria-hidden="true" className="h-5 w-5 shrink-0 text-ink-muted" />
            <span>Providers have {r.responseWindowMinutes} minutes to respond</span>
          </li>
          <li className="flex gap-3">
            <Clock aria-hidden="true" className="h-5 w-5 shrink-0 text-ink-muted" />
            <span>{r.preferredTime === "ASAP" ? "As soon as possible" : new Date(r.preferredAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}</span>
          </li>
        </ul>
      </Card>

      <Alert type="error">{actionError}</Alert>
      {canCancel && (
        <Button variant="secondary" onClick={handleCancel} loading={cancelling} className="w-full sm:w-auto">
          Cancel request
        </Button>
      )}
    </div>
  );
}
