import { useState } from "react";
import { Briefcase, Coffee, Wrench } from "lucide-react";
import { useAuth } from "../../context/AuthContext.jsx";
import { useSocketEvent } from "../../hooks/useSocketEvent.js";
import { setMyAvailability } from "../../services/worker.service.js";
import { getErrorMessage } from "../../services/api.js";
import Alert from "../../components/ui/Alert.jsx";

// Deliberately simple: large text, one big button, no menus.
export default function WorkerHomePage() {
  const { user, worker, setSession, refresh } = useAuth();
  // Provider held or released this worker for an offer.
  useSocketEvent("worker:reserved", refresh, { onReconnect: refresh });
  useSocketEvent("worker:released", refresh);
  useSocketEvent("offer:accepted", refresh);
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

      {onJob ? (
        <section className="rounded-2xl border-2 border-brand-100 bg-brand-50 p-6 text-center">
          <Wrench aria-hidden="true" className="mx-auto h-12 w-12 text-brand-600" />
          <h2 className="mt-3 text-xl font-semibold">{status === "RESERVED" ? "You are reserved for an offer" : "You have a job"}</h2>
          <p className="mt-2 text-base text-ink-secondary">
            {status === "RESERVED" ? "Your provider sent an offer with your name. Wait for the customer's answer." : "The customer accepted. Your provider will tell you where to go. Job details will appear here."}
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
    </div>
  );
}
