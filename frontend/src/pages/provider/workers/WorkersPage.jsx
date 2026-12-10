import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import { ChevronRight, Phone, UserPlus, Users } from "lucide-react";
import { useAuth } from "../../../context/AuthContext.jsx";
import { useSocketEvent } from "../../../hooks/useSocketEvent.js";
import { listWorkers } from "../../../services/worker.service.js";
import { getErrorMessage } from "../../../services/api.js";
import Alert from "../../../components/ui/Alert.jsx";
import Button from "../../../components/ui/Button.jsx";
import Spinner from "../../../components/ui/Spinner.jsx";
import WorkerStatusBadge from "../../../components/WorkerStatusBadge.jsx";

export default function WorkersPage() {
  const { provider } = useAuth();
  const [state, setState] = useState({ status: "loading", workers: [], error: "" });
  const hasServices = provider.categories.length > 0;

  const load = useCallback(async () => {
    setState((s) => ({ ...s, status: "loading", error: "" }));
    try {
      setState({ status: "ready", workers: await listWorkers(), error: "" });
    } catch (error) {
      setState({ status: "error", workers: [], error: getErrorMessage(error) });
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Worker statuses change when they are held for offers or released.
  const refreshQuietly = useCallback(() => listWorkers().then((workers) => setState({ status: "ready", workers, error: "" })).catch(() => {}), []);
  useSocketEvent("worker:reserved", refreshQuietly, { onReconnect: refreshQuietly });
  useSocketEvent("worker:released", refreshQuietly);

  const active = state.workers.filter((w) => w.isActive);
  const available = active.filter((w) => w.status === "AVAILABLE").length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Workers</h1>
          {state.status === "ready" && active.length > 0 && (
            <p className="mt-1 text-sm text-ink-secondary">
              {available} of {active.length} available now
            </p>
          )}
        </div>
        {hasServices && (
          <Link to="/provider/workers/new" className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-brand-600 px-4 text-sm font-semibold text-white hover:bg-brand-700">
            <UserPlus aria-hidden="true" className="h-4 w-4" /> Add worker
          </Link>
        )}
      </div>

      {!hasServices && (
        <Alert type="info" title="Add your services first">
          Workers' skills come from the services your business offers.{" "}
          <Link to="/provider/setup?step=business" className="font-semibold underline">
            Choose services
          </Link>
        </Alert>
      )}

      {state.status === "loading" && (
        <div className="py-12 text-center text-brand-600">
          <Spinner label="Loading workers…" />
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
      {state.status === "ready" && state.workers.length === 0 && hasServices && (
        <div className="rounded-xl border border-dashed border-line bg-white p-8 text-center">
          <Users aria-hidden="true" className="mx-auto h-10 w-10 text-ink-muted" />
          <p className="mt-3 font-semibold">No workers yet</p>
          <p className="mt-1 text-sm text-ink-secondary">You need at least one available worker to send offers to customers.</p>
        </div>
      )}
      {state.status === "ready" && state.workers.length > 0 && (
        <ul className="grid gap-3 md:grid-cols-2">
          {state.workers.map((w) => (
            <li key={w.id}>
              <Link to={`/provider/workers/${w.id}`} className={`flex items-center gap-3 rounded-xl border border-line bg-white p-4 hover:border-slate-300 ${w.isActive ? "" : "opacity-70"}`}>
                <span aria-hidden="true" className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-slate-100 text-sm font-bold text-ink-secondary">
                  {w.fullName.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase()}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate font-semibold">{w.fullName}</p>
                    <WorkerStatusBadge status={w.status} isActive={w.isActive} />
                  </div>
                  <p className="mt-0.5 flex items-center gap-1 text-sm text-ink-secondary">
                    <Phone aria-hidden="true" className="h-3.5 w-3.5" /> {w.phone?.replace("+92", "0")}
                  </p>
                  <p className="mt-0.5 truncate text-xs text-ink-muted">{w.skills.map((s) => s.name).join(", ")}</p>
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
