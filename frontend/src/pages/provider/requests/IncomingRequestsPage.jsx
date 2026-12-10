import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import { ChevronRight, Inbox, MapPin } from "lucide-react";
import { listIncomingRequests, updatePreferences } from "../../../services/provider.service.js";
import { getErrorMessage } from "../../../services/api.js";
import { useSocketEvent } from "../../../hooks/useSocketEvent.js";
import { useAuth } from "../../../context/AuthContext.jsx";
import Alert from "../../../components/ui/Alert.jsx";
import Button from "../../../components/ui/Button.jsx";
import Spinner from "../../../components/ui/Spinner.jsx";
import CategoryIcon from "../../../components/CategoryIcon.jsx";
import LanguageToggle, { pickDescription } from "../../../components/LanguageToggle.jsx";
import WindowCountdown from "../../../components/WindowCountdown.jsx";

export default function IncomingRequestsPage() {
  const { provider, refresh } = useAuth();
  const [state, setState] = useState({ status: "loading", requests: [], language: "ROMAN_URDU", error: "" });
  const [savingLanguage, setSavingLanguage] = useState(false);
  const [languageError, setLanguageError] = useState("");

  const load = useCallback(async ({ quiet = false } = {}) => {
    if (!quiet) setState((s) => ({ ...s, status: "loading", error: "" }));
    try {
      const data = await listIncomingRequests();
      setState({ status: "ready", requests: data.requests, language: data.language, error: "" });
    } catch (error) {
      if (!quiet) setState((s) => ({ ...s, status: "error", error: getErrorMessage(error) }));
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
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Incoming requests</h1>
        <LanguageToggle value={state.language} onChange={changeLanguage} disabled={savingLanguage} />
      </div>
      <Alert type="error">{languageError}</Alert>

      {!canReceive && (
        <Alert type="info">
          {provider?.verificationStatus !== "APPROVED"
            ? "You will receive requests after your business is verified."
            : "You are offline. Go online on the Home screen to receive new requests."}
        </Alert>
      )}

      {state.status === "loading" && (
        <div className="py-12 text-center text-brand-600">
          <Spinner label="Loading requests…" />
        </div>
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
        <div className="rounded-xl border border-dashed border-line bg-white p-8 text-center">
          <Inbox aria-hidden="true" className="mx-auto h-10 w-10 text-ink-muted" />
          <p className="mt-3 font-semibold">No open requests</p>
          <p className="mt-1 text-sm text-ink-secondary">New requests near you will appear here automatically.</p>
        </div>
      )}
      {state.status === "ready" && state.requests.length > 0 && (
        <ul className="space-y-2">
          {state.requests.map((r) => (
            <li key={r.requestId}>
              <Link to={`/provider/requests/${r.requestId}`} className="flex gap-3 rounded-xl border border-line bg-white p-4 hover:border-slate-300">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-600">
                  <CategoryIcon name={r.category.icon} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold">
                      {r.service?.name ?? r.category.name}
                      {!r.viewed && <span className="ml-2 rounded-full bg-brand-600 px-2 py-0.5 align-middle text-xs font-medium text-white">New</span>}
                    </p>
                    {r.accepted ? (
                      <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-sm font-medium text-teal">Accepted</span>
                    ) : r.pendingOffer ? (
                      <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-sm font-medium text-teal">Offer sent</span>
                    ) : (
                      <WindowCountdown endsAt={r.windowEndsAt} isOpen={r.isOpen} />
                    )}
                  </div>
                  <p dir="auto" className="mt-1 line-clamp-2 text-sm text-ink-secondary">
                    {pickDescription(r.descriptions, state.language)}
                  </p>
                  <p className="mt-1 flex items-center gap-1 text-xs text-ink-muted">
                    <MapPin aria-hidden="true" className="h-3.5 w-3.5" /> {r.distanceKm} km away{r.city ? ` · ${r.city}` : ""}
                    {r.preferredTime === "SCHEDULED" && " · Scheduled"}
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
