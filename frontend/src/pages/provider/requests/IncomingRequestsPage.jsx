import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import { ChevronRight, Clock, Inbox, MapPin } from "lucide-react";
import { listIncomingRequests, updatePreferences } from "../../../services/provider.service.js";
import { getErrorMessage } from "../../../services/api.js";
import { useSocketEvent } from "../../../hooks/useSocketEvent.js";
import { useAuth } from "../../../context/AuthContext.jsx";
import Alert from "../../../components/ui/Alert.jsx";
import Button from "../../../components/ui/Button.jsx";
import CategoryIcon from "../../../components/CategoryIcon.jsx";
import LanguageToggle, { pickDescription } from "../../../components/LanguageToggle.jsx";
import WindowCountdown from "../../../components/WindowCountdown.jsx";
import PageHeader from "../../../components/ui/PageHeader.jsx";
import EmptyState from "../../../components/ui/EmptyState.jsx";
import { ListSkeleton } from "../../../components/ui/PageSkeleton.jsx";
import { peek } from "../../../utils/cache.js";
import { serviceTitle } from "../../../utils/requestServices.js";

// "3:42 PM", with the date when it was not today.
function receivedAt(value) {
  const d = new Date(value);
  const today = d.toDateString() === new Date().toDateString();
  return d.toLocaleString(undefined, { timeStyle: "short", ...(!today && { dateStyle: "medium" }) });
}

const TONES = ["bg-tone-blue", "bg-tone-mint", "bg-tone-peach", "bg-tone-yellow", "bg-tone-lavender"];

export default function IncomingRequestsPage() {
  const { provider, refresh } = useAuth();
  const [state, setState] = useState(() => {
    const cached = peek("incoming");
    return cached
      ? { status: "ready", requests: cached.requests, language: cached.language, error: "" }
      : { status: "loading", requests: [], language: "ROMAN_URDU", error: "" };
  });
  const [savingLanguage, setSavingLanguage] = useState(false);
  const [languageError, setLanguageError] = useState("");

  const load = useCallback(async ({ quiet = false } = {}) => {
    if (!quiet) setState((s) => (s.status === "ready" ? s : { ...s, status: "loading", error: "" }));
    try {
      const data = await listIncomingRequests();
      setState({ status: "ready", requests: data.requests, language: data.language, error: "" });
    } catch (error) {
      if (!quiet) setState((s) => (s.status === "ready" ? s : { ...s, status: "error", error: getErrorMessage(error) }));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const reloadQuietly = useCallback(() => load({ quiet: true }), [load]);
  useSocketEvent("request:new", reloadQuietly, { onReconnect: reloadQuietly });
  // Closed requests leave the list unless this provider still has a pending offer on them.
  useSocketEvent("request:closed", reloadQuietly);
  useSocketEvent("offer:expired", reloadQuietly);
  useSocketEvent("offer:accepted", reloadQuietly);
  useSocketEvent("offer:rejected", reloadQuietly);
  useSocketEvent("offer:closed", reloadQuietly);

  async function changeLanguage(language) {
    const previous = state.language;
    setState((s) => ({ ...s, language }));
    setSavingLanguage(true);
    setLanguageError("");
    try {
      await updatePreferences({ descriptionLanguage: language });
      refresh();
    } catch (error) {
      setState((s) => ({ ...s, language: previous }));
      setLanguageError(getErrorMessage(error));
    } finally {
      setSavingLanguage(false);
    }
  }

  const canReceive = provider?.verificationStatus === "APPROVED" && provider?.isOnline;

  return (
    <div className="max-w-5xl space-y-4">
      <PageHeader
        className="!mb-2"
        icon={Inbox}
        title="Incoming requests"
        subtitle="Customers near you who need a service you offer. Open one to send an offer."
        actions={<LanguageToggle value={state.language} onChange={changeLanguage} disabled={savingLanguage} />}
      />
      <Alert type="error">{languageError}</Alert>

      {!canReceive && (
        <Alert type="info">
          {provider?.verificationStatus !== "APPROVED"
            ? "You will receive requests after your business is verified."
            : "You are offline. Go online on the Home screen to receive new requests."}
        </Alert>
      )}

      {state.status === "loading" && (
          <ListSkeleton label="Loading requests…" />
)}
      {state.status === "error" && (
        <div className="space-y-3">
          <Alert type="error">{state.error}</Alert>
          <Button variant="secondary" onClick={() => load()}>
            Try again
          </Button>
        </div>
      )}
      {state.status === "ready" && state.requests.length === 0 && (
        <EmptyState icon={Inbox} title="No open requests" text="New requests near you appear here automatically — keep this page open or turn on notifications." />
      )}
      {state.status === "ready" && state.requests.length > 0 && (
        <ul className="overflow-hidden rounded-3xl border border-line/70 bg-surface shadow-card stagger">
          {state.requests.map((r, i) => (
            <li key={r.requestId} className="border-b border-line last:border-b-0">
              <Link to={`/provider/requests/${r.requestId}`} className="flex gap-4 px-4 py-4 transition-colors hover:bg-page sm:px-5">
                <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl text-brand-600 ${TONES[i % TONES.length]}`}>
                  <CategoryIcon name={r.category.icon} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold">
                      {serviceTitle(r)}
                      {!r.viewed && <span className="ml-2 rounded-full bg-brand-600 px-1.5 py-0.5 align-middle text-[11px] font-semibold text-white">New</span>}
                    </p>
                    {r.accepted ? (
                      <span className="rounded-full bg-sky-50 px-2 py-1 text-[11px] leading-none font-semibold text-teal">Accepted</span>
                    ) : r.pendingOffer ? (
                      <span className="rounded-full bg-sky-50 px-2 py-1 text-[11px] leading-none font-semibold text-teal">Offer sent</span>
                    ) : (
                      <WindowCountdown endsAt={r.windowEndsAt} isOpen={r.isOpen} />
                    )}
                  </div>
                  <p dir="auto" className="mt-1 line-clamp-2 text-left text-sm text-ink-secondary">
                    {pickDescription(r.descriptions, state.language)}
                  </p>
                  <p className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-muted">
                    <span className="inline-flex items-center gap-1">
                      <Clock aria-hidden="true" className="h-3.5 w-3.5" /> Received {receivedAt(r.notifiedAt)}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin aria-hidden="true" className="h-3.5 w-3.5" /> {r.distanceKm} km away{r.city ? ` · ${r.city}` : ""}
                      {r.preferredTime === "SCHEDULED" && " · Scheduled"}
                    </span>
                  </p>
                </div>
                <ChevronRight aria-hidden="true" className="h-5 w-5 shrink-0 self-center text-ink-muted" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
