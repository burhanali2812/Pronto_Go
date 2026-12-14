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
import { serviceTitle } from "../../utils/requestServices.js";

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
    AVAILABLE: ["Ready for jobs", "bg-lime text-lime-ink"],
    OFFLINE: ["Off duty", "bg-page text-ink-secondary"],
    RESERVED: ["Reserved for an offer", "bg-peach text-peach-ink"],
    ASSIGNED: ["On a job", "bg-lilac text-lilac-ink"],
    BUSY: ["On a job", "bg-sky-50 text-mint-700"],
  };
  const [pillText, pillTone] = STATUS_PILL[status] ?? STATUS_PILL.OFFLINE;

  return (
    <div className="mx-auto max-w-lg space-y-5">
      <section className="bg-hero relative flex items-center gap-4 overflow-hidden rounded-3xl p-5 text-white shadow-lift sm:p-6">
        <div aria-hidden="true" className="pointer-events-none absolute -right-12 -bottom-16 h-44 w-44 rounded-full bg-sky/40 blur-3xl" />
        <span className="relative grid h-14 w-14 shrink-0 place-items-center rounded-full bg-white text-xl font-extrabold text-navy-900 ring-4 ring-white/20">
          {user.fullName.trim().charAt(0).toUpperCase()}
        </span>
        <div className="relative min-w-0 flex-1">
          <h1 className="truncate text-2xl font-extrabold tracking-tight">Hello, {user.fullName.split(" ")[0]} 👋</h1>
          {worker?.provider && <p className="truncate text-base text-white/75">You work with {worker.provider.businessName}</p>}
        </div>
        <span className={`relative hidden shrink-0 rounded-full px-3 py-1.5 text-xs font-bold sm:inline ${pillTone}`}>{pillText}</span>
      </section>

      {jobs?.length > 0 ? (
        <section className="space-y-3">
          <h2 className="flex items-center gap-2 text-xl font-extrabold tracking-tight">
            <span aria-hidden="true" className="h-2 w-2 rounded-full bg-sky" /> {jobs.length === 1 ? "Your job" : "Your jobs"}
          </h2>
          <ul className="space-y-3">
            {jobs.map((job) => (
              <li key={job.id}>
                <Link to={`/worker/jobs/${job.id}`} className="block rounded-3xl border border-line/70 bg-surface p-5 shadow-card transition-all hover:-translate-y-0.5 hover:shadow-lift">
                  <div className="flex items-center gap-3">
                    <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-brand-gradient text-white shadow-brand">
                      <Wrench aria-hidden="true" className="h-6 w-6" />
                    </span>
                    <span className="min-w-0 flex-1 text-lg font-bold">{serviceTitle(job)}</span>
                    <ChevronRight aria-hidden="true" className="h-6 w-6 shrink-0 text-brand-600" />
                  </div>
                  <p className="mt-3 flex items-start gap-2 text-base text-ink-secondary">
                    <MapPin aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0" />
                    {[job.location.addressLine, job.location.city].filter(Boolean).join(", ")}
                  </p>
                  <div className="mt-3">
                    <JobStatusBadge status={job.status} />
                  </div>
                  <span className="mt-4 flex min-h-14 items-center justify-center rounded-full bg-navy-900 text-lg font-bold text-white shadow-lift">Open job</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : onJob ? (
        <section className="rounded-3xl bg-tone-lavender p-7 text-center">
          <span className="mx-auto grid h-20 w-20 place-items-center rounded-full bg-surface text-brand-600 shadow-card">
            <Wrench aria-hidden="true" className="h-10 w-10" />
          </span>
          <h2 className="mt-4 text-xl font-bold">{status === "RESERVED" ? "You are reserved for an offer" : "You have a job"}</h2>
          <p className="mt-2 text-base text-ink-secondary">
            {status === "RESERVED" ? "Your provider sent an offer with your name. Wait for the customer's answer." : "Loading your job…"}
          </p>
        </section>
      ) : (
        <section className={`rounded-3xl p-7 text-center transition-colors ${available ? "bg-tone-blue" : "border border-line/70 bg-surface shadow-card"}`}>
          <span className={`mx-auto grid h-20 w-20 place-items-center rounded-full shadow-card ${available ? "bg-surface text-teal motion-safe:animate-float" : "bg-page text-ink-muted"}`}>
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
            className={`mt-6 min-h-14 w-full rounded-full text-lg font-bold transition-all disabled:opacity-60 ${available ? "border border-line bg-surface text-ink hover:bg-page" : "bg-navy-900 text-white shadow-lift hover:-translate-y-0.5 hover:bg-navy-800"}`}
          >
            {busy ? "Please wait…" : available ? "Go off duty" : "I am ready for jobs"}
          </button>
        </section>
      )}

      <Alert type="error">{error}</Alert>
      <Link to="/worker/jobs/past" className="group flex min-h-16 items-center gap-3 rounded-3xl border border-line/70 bg-surface px-5 shadow-card transition-all hover:-translate-y-0.5 hover:shadow-lift">
        <span className="grid h-11 w-11 place-items-center rounded-2xl bg-peach text-peach-ink">
          <History aria-hidden="true" className="h-5 w-5" />
        </span>
        <span className="flex-1 text-lg font-semibold">Past jobs</span>
        <ChevronRight aria-hidden="true" className="h-5 w-5 text-ink-muted" />
      </Link>
    </div>
  );
}
