import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import { ChevronRight, ClipboardList, Plus } from "lucide-react";
import { listRequests } from "../../services/request.service.js";
import { useSocketEvent } from "../../hooks/useSocketEvent.js";
import { getErrorMessage } from "../../services/api.js";
import Alert from "../../components/ui/Alert.jsx";
import Button from "../../components/ui/Button.jsx";
import Spinner from "../../components/ui/Spinner.jsx";
import CategoryIcon from "../../components/CategoryIcon.jsx";
import RequestStatusBadge from "../../components/RequestStatusBadge.jsx";

export default function RequestsPage() {
  const [state, setState] = useState({ status: "loading", items: [], error: "" });

  const load = useCallback(async () => {
    setState((s) => ({ ...s, status: "loading", error: "" }));
    try {
      setState({ status: "ready", items: await listRequests(), error: "" });
    } catch (error) {
      setState({ status: "error", items: [], error: getErrorMessage(error) });
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Keep statuses fresh without the loading spinner.
  const refreshQuietly = useCallback(() => listRequests().then((items) => setState({ status: "ready", items, error: "" })).catch(() => {}), []);
  useSocketEvent("request:updated", refreshQuietly, { onReconnect: refreshQuietly });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">My requests</h1>
        <Link to="/app/request/new" className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-brand-600 px-4 text-sm font-semibold text-white hover:bg-brand-700">
          <Plus aria-hidden="true" className="h-4 w-4" /> New request
        </Link>
      </div>

      {state.status === "loading" && (
        <div className="py-12 text-center text-brand-600">
          <Spinner label="Loading requests…" />
        </div>
      )}
      {state.status === "error" && (
        <div className="space-y-3">
          <Alert type="error">{state.error}</Alert>
          <Button variant="secondary" onClick={load}>
            Try again
          </Button>
        </div>
      )}
      {state.status === "ready" && state.items.length === 0 && (
        <div className="rounded-xl border border-dashed border-line bg-white p-8 text-center">
          <ClipboardList aria-hidden="true" className="mx-auto h-10 w-10 text-ink-muted" />
          <p className="mt-3 font-semibold">No requests yet</p>
          <p className="mt-1 text-sm text-ink-secondary">Describe a problem and nearby providers can send you offers.</p>
        </div>
      )}
      {state.status === "ready" && state.items.length > 0 && (
        <ul className="space-y-2">
          {state.items.map((r) => (
            <li key={r.id}>
              <Link to={`/app/requests/${r.id}`} className="flex items-center gap-3 rounded-xl border border-line bg-white p-4 hover:border-slate-300">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-600">
                  <CategoryIcon name={r.category.icon} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate font-semibold">{r.service?.name ?? r.category.name}</p>
                    <RequestStatusBadge status={r.status} />
                  </div>
                  <p dir="auto" className="mt-0.5 truncate text-sm text-ink-secondary">{r.description}</p>
                  <p className="mt-0.5 text-xs text-ink-muted">{new Date(r.createdAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}</p>
                </div>
                <ChevronRight aria-hidden="true" className="h-5 w-5 shrink-0 text-ink-muted" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
