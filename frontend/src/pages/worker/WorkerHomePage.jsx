import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import { Briefcase, ChevronRight, Coffee, MapPin, Wrench } from "lucide-react";
import { listMyJobs } from "../../services/job.service.js";
import { JobStatusBadge } from "../../components/job/JobParts.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { useSocketEvent } from "../../hooks/useSocketEvent.js";
import { setMyAvailability } from "../../services/worker.service.js";
import { getErrorMessage } from "../../services/api.js";
import Alert from "../../components/ui/Alert.jsx";

// Deliberately simple: large text, one big button, no menus.
export default function WorkerHomePage() {
  const { user, worker, setSession, refresh } = useAuth();
  // Provider held or released this worker for an offer.
  const [jobs, setJobs] = useState(null);
  const loadJobs = useCallback(() => {
    listMyJobs("active")
      .then(setJobs)
      .catch(() => setJobs([]));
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

  return (
    <div className="mx-auto max-w-lg space-y-5">
      <div>
        <h1 className="text-2xl font-bold">Hello, {user.fullName.split(" ")[0]}</h1>
        {worker?.provider && <p className="mt-1 text-lg text-ink-secondary">You work with {worker.provider.businessName}</p>}
      </div>

      {jobs?.length > 0 ? (
        <section className="space-y-3">
          <h2 className="text-xl font-semibold">{jobs.length === 1 ? "Your job" : "Your jobs"}</h2>
          <ul className="space-y-3">
            {jobs.map((job) => (
              <li key={job.id}>
                <Link to={`/worker/jobs/${job.id}`} className="block rounded-2xl border-2 border-brand-100 bg-brand-50 p-5 hover:border-brand-600">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-lg font-bold">{job.service?.name ?? job.category.name}</span>
                    <ChevronRight aria-hidden="true" className="h-6 w-6 shrink-0 text-brand-600" />
                  </div>
                  <p className="mt-1 flex items-start gap-2 text-base text-ink-secondary">
                    <MapPin aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0" />
                    {[job.location.addressLine, job.location.city].filter(Boolean).join(", ")}
                  </p>
                  <div className="mt-3">
                    <JobStatusBadge status={job.status} />
                  </div>
                  <span className="mt-4 flex min-h-14 items-center justify-center rounded-xl bg-brand-600 text-lg font-bold text-white">Open job</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : onJob ? (
        <section className="rounded-2xl border-2 border-brand-100 bg-brand-50 p-6 text-center">
          <Wrench aria-hidden="true" className="mx-auto h-12 w-12 text-brand-600" />
          <h2 className="mt-3 text-xl font-semibold">{status === "RESERVED" ? "You are reserved for an offer" : "You have a job"}</h2>
          <p className="mt-2 text-base text-ink-secondary">
            {status === "RESERVED" ? "Your provider sent an offer with your name. Wait for the customer's answer." : "Loading your job…"}
          </p>
        </section>
      ) : (
        <section className={`rounded-2xl border-2 p-6 text-center ${available ? "border-emerald-200 bg-emerald-50" : "border-line bg-white"}`}>
          {available ? (
            <Briefcase aria-hidden="true" className="mx-auto h-12 w-12 text-teal" />
          ) : (
            <Coffee aria-hidden="true" className="mx-auto h-12 w-12 text-ink-muted" />
          )}
          <h2 className="mt-3 text-xl font-semibold">{available ? "You are ready for jobs" : "You are off duty"}</h2>
          <p className="mt-2 text-base text-ink-secondary">
            {available ? "Your provider can give you new jobs." : "You will not get new jobs while off duty."}
          </p>
          <button
            type="button"
            onClick={toggle}
            disabled={busy}
            className={`mt-5 min-h-14 w-full rounded-xl text-lg font-bold text-white disabled:opacity-60 ${available ? "bg-slate-600 hover:bg-slate-700" : "bg-teal hover:opacity-90"}`}
          >
            {busy ? "Please wait…" : available ? "Go off duty" : "I am ready for jobs"}
          </button>
        </section>
      )}

      <Alert type="error">{error}</Alert>
      <Link to="/worker/jobs/past" className="flex min-h-14 items-center justify-center rounded-xl border-2 border-line bg-white text-lg font-semibold">
        Past jobs
      </Link>
    </div>
  );
}
