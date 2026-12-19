import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { CalendarClock, ChevronRight, ClipboardList, MapPin, Plus } from "lucide-react";
import { listRequests } from "../../services/request.service.js";
import { useRequestUpdates } from "../../hooks/useRequestUpdates.js";
import { getErrorMessage } from "../../services/api.js";
import Alert from "../../components/ui/Alert.jsx";
import Button from "../../components/ui/Button.jsx";
import CategoryIcon from "../../components/CategoryIcon.jsx";
import RequestStatusBadge from "../../components/RequestStatusBadge.jsx";
import SendAgainLink from "../../components/SendAgainLink.jsx";
import PageHeader from "../../components/ui/PageHeader.jsx";
import EmptyState from "../../components/ui/EmptyState.jsx";
import Segmented from "../../components/ui/Segmented.jsx";
import { ListSkeleton } from "../../components/ui/PageSkeleton.jsx";
import { peek } from "../../utils/cache.js";
import { serviceTitle } from "../../utils/requestServices.js";

// Expired requests (NO_RESPONSE) are listed under Past; they can still be searched again.
const OPEN = ["SUBMITTED", "SEARCHING", "ACCEPTED"];
const TONES = ["bg-tone-mint", "bg-tone-blue", "bg-tone-peach", "bg-tone-yellow", "bg-tone-lavender"];

export default function RequestsPage() {
  // Start from the last loaded list (if any) and refresh in the background.
  const [state, setState] = useState(() => {
    const cached = peek("requests");
    return cached ? { status: "ready", items: cached, error: "" } : { status: "loading", items: [], error: "" };
  });
  const [tab, setTab] = useState("open");

  const load = useCallback(async () => {
    setState((s) => (s.status === "ready" ? s : { ...s, status: "loading", error: "" }));
    try {
      setState({ status: "ready", items: await listRequests(), error: "" });
    } catch (error) {
      setState((s) => (s.status === "ready" ? s : { status: "error", items: [], error: getErrorMessage(error) }));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Keep statuses fresh without the loading spinner.
  const refreshQuietly = useCallback(() => listRequests().then((items) => setState({ status: "ready", items, error: "" })).catch(() => {}), []);
  useRequestUpdates(refreshQuietly);

  const counts = useMemo(() => {
    const open = state.items.filter((r) => OPEN.includes(r.status)).length;
    return { open, past: state.items.length - open, all: state.items.length };
  }, [state.items]);
  const shown = state.items.filter((r) => (tab === "all" ? true : tab === "open" ? OPEN.includes(r.status) : !OPEN.includes(r.status)));

  return (
    <div className="max-w-5xl">
      <PageHeader
        icon={ClipboardList}
        title="My requests"
        subtitle="Follow offers, jobs and price approvals for everything you asked for."
        actions={
          <Link to="/app/request/new" className="inline-flex min-h-11 items-center gap-2 rounded-full bg-brand-600 px-5 shadow-brand transition-all hover:-translate-y-px text-sm font-semibold text-white hover:bg-brand-700 dark:hover:bg-brand-500">
            <Plus aria-hidden="true" className="h-4 w-4" /> New request
          </Link>
        }
      />

      {state.status === "ready" && state.items.length > 0 && (
        <Segmented
          label="Filter requests"
          className="mb-4"
          value={tab}
          onChange={setTab}
          options={[
            { value: "open", label: "Active", count: counts.open },
            { value: "past", label: "Past", count: counts.past },
            { value: "all", label: "All", count: counts.all },
          ]}
        />
      )}

      {state.status === "loading" && (
          <ListSkeleton label="Loading requests…" />
)}
      {state.status === "error" && (
        <div className="space-y-3">
          <Alert type="error">{state.error}</Alert>
          <Button variant="secondary" onClick={load}>
            Try again
          </Button>
        </div>
      )}
      {state.status === "ready" && shown.length === 0 && (
        <EmptyState
          icon={ClipboardList}
          title={state.items.length === 0 ? "No requests yet" : tab === "open" ? "No active requests" : "Nothing here yet"}
          text={state.items.length === 0 ? "Describe a problem and verified providers nearby can send you offers." : "Requests move here as they change status."}
          action={
            state.items.length === 0 && (
              <Link to="/app/request/new" className="inline-flex min-h-11 items-center gap-2 rounded-full bg-brand-600 px-5 shadow-brand transition-all hover:-translate-y-px text-sm font-semibold text-white hover:bg-brand-700 dark:hover:bg-brand-500">
                <Plus aria-hidden="true" className="h-4 w-4" /> Request a service
              </Link>
            )
          }
        />
      )}
      {state.status === "ready" && shown.length > 0 && (
        <ul className="overflow-hidden rounded-3xl border border-line/70 bg-surface shadow-card stagger">
          {shown.map((r, i) => (
            <li key={r.id} className="border-b border-line last:border-b-0">
              <Link to={`/app/requests/${r.id}`} className="flex items-center gap-4 px-4 py-4 transition-colors hover:bg-page sm:px-5">
                <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl text-brand-600 ${TONES[i % TONES.length]}`}>
                  <CategoryIcon name={r.category.icon} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate font-semibold">{serviceTitle(r)}</p>
                    <RequestStatusBadge status={r.status} />
                  </div>
                  <p dir="auto" className="mt-1 truncate text-left text-sm text-ink-secondary">{r.description}</p>
                  <p className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-muted">
                    <span className="inline-flex items-center gap-1">
                      <CalendarClock aria-hidden="true" className="h-3.5 w-3.5" />
                      {new Date(r.createdAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
                    </span>
                    {(r.location?.addressLine ?? r.addressLine) && (
                      <span className="inline-flex min-w-0 items-center gap-1">
                        <MapPin aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{r.location?.addressLine ?? r.addressLine}</span>
                      </span>
                    )}
                  </p>
                </div>
                <ChevronRight aria-hidden="true" className="h-5 w-5 shrink-0 text-ink-muted" />
              </Link>
              {!OPEN.includes(r.status) && (
                <div className="-mt-1 pb-4 pl-[76px] sm:pl-20">
                  <SendAgainLink requestId={r.id} small />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
