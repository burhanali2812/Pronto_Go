import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import { Briefcase, ChevronRight, Coffee, History, MapPin, Wrench } from "lucide-react";
import { listMyJobs } from "../../services/job.service.js";
import { JobStatusBadge } from "../../components/job/JobParts.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { useSocketEvent } from "../../hooks/useSocketEvent.js";
import { setMyAvailability } from "../../services/worker.service.js";
import { getErrorMessage } from "../../services/api.js";
import Alert from "../../components/ui/Alert.jsx";
import { peek } from "../../utils/cache.js";

// Deliberately simple: large text, one big button, no menus.
export default function WorkerHomePage() {
  const { user, worker, setSession, refresh } = useAuth();
  // Provider held or released this worker for an offer.
  const [jobs, setJobs] = useState(() => peek("my-jobs:active") ?? null);
  const loadJobs = useCallback(() => {
    listMyJobs("active")
      .then(setJobs)
      .catch(() => setJobs((j) => j ?? []));
  }, []);
  const reload = useCallback(() => {
    refresh();
    loadJobs();
  }, [refresh, loadJobs]);
  useEffect(() => {
    loadJobs();
  }, [loadJobs]);
  useSocketEvent("worker:reserved", refresh, { onReconnect: reload });
  useSocketEvent("worker:released", refresh);
  useSocketEvent("job:assigned", reload);
  useSocketEvent("job:status_updated", loadJobs);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const status = worker?.status ?? "OFFLINE";
  const onJob = ["RESERVED", "ASSIGNED", "BUSY"].includes(status);
  const available = status === "AVAILABLE";

  async function toggle() {
    setBusy(true);
    setError("");
    try {
      const next = await setMyAvailability(available ? "OFFLINE" : "AVAILABLE");
      setSession((s) => ({ ...s, worker: { ...s.worker, status: next } }));
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  const STATUS_PILL = {
    AVAILABLE: ["Ready for jobs", "bg-emerald-50 text-emerald-700"],
    OFFLINE: ["Off duty", "bg-page text-ink-secondary ring-1 ring-line"],
    RESERVED: ["Reserved for an offer", "bg-amber-50 text-amber-700"],
    ASSIGNED: ["On a job", "bg-brand-50 text-brand-700"],
    BUSY: ["On a job", "bg-brand-50 text-brand-700"],
  };
  const [pillText, pillTone] = STATUS_PILL[status] ?? STATUS_PILL.OFFLINE;

  return (
    <div className="mx-auto max-w-lg space-y-5">
      <section className="flex items-center gap-4 rounded-xl border border-line bg-white p-5 shadow-card">
        <span className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-brand-50 text-xl font-bold text-brand-600">
          {user.fullName.trim().charAt(0).toUpperCase()}
        </span>
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-2xl font-bold">Hello, {user.fullName.split(" ")[0]}</h1>
          {worker?.provider && <p className="truncate text-base text-ink-secondary">You work with {worker.provider.businessName}</p>}
        </div>
        <span className={`hidden shrink-0 rounded-md px-2.5 py-1.5 text-xs font-semibold sm:inline ${pillTone}`}>{pillText}</span>
      </section>

      {jobs?.length > 0 ? (
        <section className="space-y-3">
          <h2 className="text-xl font-semibold">{jobs.length === 1 ? "Your job" : "Your jobs"}</h2>
          <ul className="space-y-3">
            {jobs.map((job) => (
              <li key={job.id}>
                <Link to={`/worker/jobs/${job.id}`} className="block rounded-xl border border-brand-100 bg-white p-5 shadow-card hover:border-brand-600">
                  <div className="flex items-center gap-3">
                    <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600">
                      <Wrench aria-hidden="true" className="h-6 w-6" />
                    </span>
                    <span className="min-w-0 flex-1 text-lg font-bold">{job.service?.name ?? job.category.name}</span>
                    <ChevronRight aria-hidden="true" className="h-6 w-6 shrink-0 text-brand-600" />
                  </div>
                  <p className="mt-3 flex items-start gap-2 text-base text-ink-secondary">
                    <MapPin aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0" />
                    {[job.location.addressLine, job.location.city].filter(Boolean).join(", ")}
                  </p>
                  <div className="mt-3">
                    <JobStatusBadge status={job.status} />
                  </div>
                  <span className="mt-4 flex min-h-14 items-center justify-center rounded-lg bg-brand-600 text-lg font-bold text-white">Open job</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : onJob ? (
        <section className="rounded-xl border border-brand-100 bg-brand-50 p-7 text-center">
          <span className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-white text-brand-600 shadow-card">
            <Wrench aria-hidden="true" className="h-10 w-10" />
          </span>
          <h2 className="mt-4 text-xl font-bold">{status === "RESERVED" ? "You are reserved for an offer" : "You have a job"}</h2>
          <p className="mt-2 text-base text-ink-secondary">
            {status === "RESERVED" ? "Your provider sent an offer with your name. Wait for the customer's answer." : "Loading your job…"}
          </p>
        </section>
      ) : (
        <section className={`rounded-xl border p-7 text-center ${available ? "border-emerald-200 bg-emerald-50" : "border-line bg-white shadow-card"}`}>
          <span className={`mx-auto grid h-20 w-20 place-items-center rounded-full shadow-card ${available ? "bg-white text-emerald-600" : "bg-page text-ink-muted"}`}>
            {available ? <Briefcase aria-hidden="true" className="h-10 w-10" /> : <Coffee aria-hidden="true" className="h-10 w-10" />}
          </span>
          <h2 className="mt-4 text-xl font-bold">{available ? "You are ready for jobs" : "You are off duty"}</h2>
          <p className="mt-2 text-base text-ink-secondary">
            {available ? "Your provider can give you new jobs. We will tell you when one arrives." : "You will not get new jobs while off duty."}
          </p>
          <button
            type="button"
            onClick={toggle}
            disabled={busy}
            className={`mt-6 min-h-14 w-full rounded-lg text-lg font-bold disabled:opacity-60 ${available ? "border border-line bg-white text-ink hover:bg-page" : "bg-emerald-600 text-white hover:bg-emerald-700"}`}
          >
            {busy ? "Please wait…" : available ? "Go off duty" : "I am ready for jobs"}
          </button>
        </section>
      )}

      <Alert type="error">{error}</Alert>
      <Link to="/worker/jobs/past" className="flex min-h-16 items-center gap-3 rounded-xl border border-line bg-white px-5 shadow-card hover:bg-page">
        <span className="grid h-10 w-10 place-items-center rounded-lg bg-page text-ink-secondary ring-1 ring-line">
          <History aria-hidden="true" className="h-5 w-5" />
        </span>
        <span className="flex-1 text-lg font-semibold">Past jobs</span>
        <ChevronRight aria-hidden="true" className="h-5 w-5 text-ink-muted" />
      </Link>
    </div>
  );
}
