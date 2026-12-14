import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import { ChevronRight, Phone, UserPlus, Users } from "lucide-react";
import { useAuth } from "../../../context/AuthContext.jsx";
import { useSocketEvent } from "../../../hooks/useSocketEvent.js";
import { listWorkers } from "../../../services/worker.service.js";
import { getErrorMessage } from "../../../services/api.js";
import Alert from "../../../components/ui/Alert.jsx";
import Button from "../../../components/ui/Button.jsx";
import WorkerStatusBadge from "../../../components/WorkerStatusBadge.jsx";
import PageHeader from "../../../components/ui/PageHeader.jsx";
import EmptyState from "../../../components/ui/EmptyState.jsx";
import { ListSkeleton } from "../../../components/ui/PageSkeleton.jsx";
import { peek } from "../../../utils/cache.js";
import { formatPhone } from "../../../utils/phone.js";

const AVATAR_TONES = ["bg-tone-blue", "bg-tone-mint", "bg-tone-peach", "bg-tone-yellow", "bg-tone-lavender"];

export default function WorkersPage() {
  const { provider } = useAuth();
  const [state, setState] = useState(() => {
    const cached = peek("workers");
    return cached ? { status: "ready", workers: cached, error: "" } : { status: "loading", workers: [], error: "" };
  });
  const hasServices = provider.categories.length > 0;

  const load = useCallback(async () => {
    setState((s) => (s.status === "ready" ? s : { ...s, status: "loading", error: "" }));
    try {
      setState({ status: "ready", workers: await listWorkers(), error: "" });
    } catch (error) {
      setState((s) => (s.status === "ready" ? s : { status: "error", workers: [], error: getErrorMessage(error) }));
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
  const onJobs = active.filter((w) => ["RESERVED", "ASSIGNED", "BUSY"].includes(w.status)).length;
  const addButton = (
    <Link to="/provider/workers/new" className="inline-flex min-h-11 items-center gap-2 rounded-full bg-brand-600 px-5 shadow-brand transition-all hover:-translate-y-px text-sm font-semibold text-white hover:bg-brand-700 dark:hover:bg-brand-500">
      <UserPlus aria-hidden="true" className="h-4 w-4" /> Add worker
    </Link>
  );

  return (
    <div className="max-w-5xl space-y-4">
      <PageHeader
        className="!mb-2"
        icon={Users}
        title="Workers"
        subtitle="Your team. Each worker can be sent on one job at a time."
        actions={hasServices && addButton}
      />

      {state.status === "ready" && active.length > 0 && (
        <dl className="stagger grid grid-cols-3 gap-3">
          {[
            ["Active workers", active.length, "text-ink"],
            ["Available now", available, "text-teal"],
            ["On jobs", onJobs, "text-brand-600"],
          ].map(([label, value, cls]) => (
            <div key={label} className="rounded-3xl border border-line/70 bg-surface px-4 py-3 shadow-card">
              <dt className="text-xs text-ink-muted">{label}</dt>
              <dd className={`mt-1 text-2xl font-bold ${cls}`}>{value}</dd>
            </div>
          ))}
        </dl>
      )}

      {!hasServices && (
        <Alert type="info" title="Add your services first">
          Workers' skills come from the services your business offers.{" "}
          <Link to="/provider/setup?step=business" className="font-semibold underline">
            Choose services
          </Link>
        </Alert>
      )}

      {state.status === "loading" && (
          <ListSkeleton label="Loading workers…" />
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
        <EmptyState icon={Users} title="No workers yet" text="You need at least one available worker to send offers to customers." action={addButton} />
      )}
      {state.status === "ready" && state.workers.length > 0 && (
        <ul className="stagger grid gap-3 md:grid-cols-2">
          {state.workers.map((w, i) => (
            <li key={w.id}>
              <Link to={`/provider/workers/${w.id}`} className={`flex h-full items-center gap-4 rounded-3xl border border-line/70 bg-surface p-4 shadow-card lift hover:border-brand-200 sm:p-5 ${w.isActive ? "" : "opacity-70"}`}>
                <span aria-hidden="true" className={`grid h-12 w-12 shrink-0 place-items-center rounded-full text-sm font-bold text-brand-700 ${AVATAR_TONES[i % AVATAR_TONES.length]}`}>
                  {w.fullName.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase()}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate font-semibold">{w.fullName}</p>
                    <WorkerStatusBadge status={w.status} isActive={w.isActive} />
                  </div>
                  <p className="mt-1 flex items-center gap-1 text-sm text-ink-secondary">
                    <Phone aria-hidden="true" className="h-3.5 w-3.5" /> {formatPhone(w.phone)}
                  </p>
                  {w.skills.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {w.skills.slice(0, 3).map((sk) => (
                        <span key={sk.id ?? sk.name} className="rounded-full bg-page px-1.5 py-0.5 text-[11px] font-medium text-ink-secondary">
                          {sk.name}
                        </span>
                      ))}
                      {w.skills.length > 3 && <span className="px-1 py-0.5 text-[11px] text-ink-muted">+{w.skills.length - 3} more</span>}
                    </div>
                  )}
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
