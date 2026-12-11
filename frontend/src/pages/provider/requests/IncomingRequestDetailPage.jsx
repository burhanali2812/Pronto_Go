import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { Clock, MapPin, Mic } from "lucide-react";
import { getIncomingRequest } from "../../../services/provider.service.js";
import { apiFileUrl, getErrorMessage } from "../../../services/api.js";
import { useSocketEvent } from "../../../hooks/useSocketEvent.js";
import Card from "../../../components/ui/Card.jsx";
import Alert from "../../../components/ui/Alert.jsx";
import Spinner from "../../../components/ui/Spinner.jsx";
import CategoryIcon from "../../../components/CategoryIcon.jsx";
import LanguageToggle, { pickDescription } from "../../../components/LanguageToggle.jsx";
import WindowCountdown from "../../../components/WindowCountdown.jsx";
import RespondPanel from "./RespondPanel.jsx";
import JobSummaryCard from "../../../components/JobSummaryCard.jsx";
import PageHeader from "../../../components/ui/PageHeader.jsx";
import { serviceTitle, serviceNames } from "../../../utils/requestServices.js";

export default function IncomingRequestDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [state, setState] = useState({ status: "loading", request: null, error: "" });
  const [language, setLanguage] = useState(null); // per-request switch; starts at the saved preference

  const load = useCallback(async () => {
    try {
      const request = await getIncomingRequest(id);
      setState({ status: "ready", request, error: "" });
      setLanguage((l) => l ?? request.language);
    } catch (error) {
      setState({ status: "error", request: null, error: getErrorMessage(error) });
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  // Window closed, offer expired, or a worker hold ended: reload the authoritative state.
  const reloadIfMine = (payload) => payload?.requestId === id && load();
  useSocketEvent("request:closed", reloadIfMine, { onReconnect: load });
  useSocketEvent("offer:expired", reloadIfMine);
  useSocketEvent("worker:released", reloadIfMine);
  useSocketEvent("offer:accepted", reloadIfMine);
  useSocketEvent("offer:rejected", reloadIfMine);
  useSocketEvent("offer:closed", reloadIfMine);

  const handleChange = (request) => (request ? setState({ status: "ready", request, error: "" }) : load());

  if (state.status === "loading") {
    return (
      <div className="py-12 text-center text-brand-600">
        <Spinner label="Loading request…" />
      </div>
    );
  }
  if (state.status === "error") return <Alert type="error">{state.error}</Alert>;

  const r = state.request;
  const isUrdu = language === "URDU" && r.descriptions.urdu;

  return (
    <div className="max-w-6xl">
      <PageHeader
        back={{ to: "/provider/requests", label: "Incoming requests" }}
        icon={() => <CategoryIcon name={r.category.icon} className="h-6 w-6" />}
        title={serviceTitle(r)}
        subtitle={serviceNames(r)}
        actions={<WindowCountdown endsAt={r.windowEndsAt} isOpen={r.isOpen} />}
      />

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="min-w-0 space-y-5">
          {r.job && <JobSummaryCard job={r.job} preferredAt={r.preferredAt} audience="provider" />}

          {!r.job && r.offer && ["REJECTED", "CLOSED"].includes(r.offer.status) && (
            <Alert type="info">{r.offer.status === "REJECTED" ? "The customer rejected your offer." : "The customer chose another offer."}</Alert>
          )}

          {!r.job && !r.isOpen && r.offer?.status !== "PENDING" && !["REJECTED", "CLOSED"].includes(r.offer?.status) && (
            <Alert type="info">{r.skipped ? "You skipped this request." : "This request is no longer open for responses."}</Alert>
          )}

          <Card>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-semibold">Customer’s problem</h2>
              <LanguageToggle value={language} onChange={setLanguage} />
            </div>
            <p dir="auto" lang={isUrdu ? "ur" : undefined} className={`mt-3 whitespace-pre-line ${isUrdu ? "text-lg leading-loose" : "text-sm leading-relaxed"}`}>
              {pickDescription(r.descriptions, language)}
            </p>
            {r.usedVoice && (
              <p className="mt-2 flex items-center gap-1 text-xs text-ink-muted">
                <Mic aria-hidden="true" className="h-3.5 w-3.5" /> Described by voice
              </p>
            )}
            {r.images.length > 0 && (
              <ul className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-5">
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
            <h2 className="text-sm font-bold">Job details</h2>
            <dl className="mt-3 grid gap-4 sm:grid-cols-2">
              <div className="flex gap-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-2xl bg-page text-ink-muted ring-1 ring-line">
                  <MapPin aria-hidden="true" className="h-4 w-4" />
                </span>
                <div>
                  <dt className="text-[11px] font-medium text-ink-muted">Distance</dt>
                  <dd className="text-sm font-medium">
                    About {r.distanceKm} km from your shop{r.city ? ` · ${r.city}` : ""}
                  </dd>
                </div>
              </div>
              <div className="flex gap-3">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-2xl bg-page text-ink-muted ring-1 ring-line">
                  <Clock aria-hidden="true" className="h-4 w-4" />
                </span>
                <div>
                  <dt className="text-[11px] font-medium text-ink-muted">Customer wants it</dt>
                  <dd className="text-sm font-medium">
                    {r.preferredTime === "ASAP" ? "As soon as possible" : new Date(r.preferredAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
                  </dd>
                </div>
              </div>
            </dl>
          </Card>
        </div>

        {!r.job && (
          <aside className="xl:sticky xl:top-24">
            <RespondPanel request={r} onChange={handleChange} onSkipped={() => navigate("/provider/requests", { replace: true })} />
          </aside>
        )}
      </div>
    </div>
  );
}
