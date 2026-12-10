import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import { ArrowLeft } from "lucide-react";
import { useAuth } from "../../../context/AuthContext.jsx";
import * as workerApi from "../../../services/worker.service.js";
import { getErrorMessage } from "../../../services/api.js";
import Card from "../../../components/ui/Card.jsx";
import Alert from "../../../components/ui/Alert.jsx";
import Button from "../../../components/ui/Button.jsx";
import Spinner from "../../../components/ui/Spinner.jsx";
import WorkerStatusBadge from "../../../components/WorkerStatusBadge.jsx";
import CredentialsCard from "../../../components/CredentialsCard.jsx";
import WorkerForm from "./WorkerForm.jsx";

const MANUAL = ["AVAILABLE", "OFFLINE"];

export default function WorkerDetailPage() {
  const { id } = useParams();
  const { provider } = useAuth();
  const [state, setState] = useState({ status: "loading", worker: null, error: "" });
  const [busy, setBusy] = useState("");
  const [feedback, setFeedback] = useState({ type: "", text: "" });
  const [newPassword, setNewPassword] = useState("");

  const load = useCallback(async () => {
    try {
      setState({ status: "ready", worker: await workerApi.getWorker(id), error: "" });
    } catch (error) {
      setState({ status: "error", worker: null, error: getErrorMessage(error) });
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  async function run(key, fn, successText) {
    setBusy(key);
    setFeedback({ type: "", text: "" });
    try {
      const result = await fn();
      if (result && typeof result === "object") setState((s) => ({ ...s, worker: result }));
      if (successText) setFeedback({ type: "success", text: successText });
      return result;
    } catch (error) {
      setFeedback({ type: "error", text: getErrorMessage(error) });
      return null;
    } finally {
      setBusy("");
    }
  }

  if (state.status === "loading") {
    return (
      <div className="py-12 text-center text-brand-600">
        <Spinner label="Loading worker…" />
      </div>
    );
  }
  if (state.status === "error") return <Alert type="error">{state.error}</Alert>;

  const w = state.worker;
  const canToggle = w.isActive && MANUAL.includes(w.status);
  // Include any current skills the business no longer offers so they are visible and removable.
  const categories = [...provider.categories, ...w.skills.filter((s) => !provider.categories.some((c) => c.id === s.id))];

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <Link to="/provider/workers" className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-ink-secondary hover:text-ink">
        <ArrowLeft aria-hidden="true" className="h-4 w-4" /> Workers
      </Link>

      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold tracking-tight">{w.fullName}</h1>
        <WorkerStatusBadge status={w.status} isActive={w.isActive} />
      </div>

      <Alert type={feedback.type || "info"}>{feedback.text}</Alert>

      {newPassword && <CredentialsCard name={w.fullName} phone={w.phone} password={newPassword} />}

      {w.isActive && (
        <Card>
          <h2 className="font-semibold">Availability</h2>
          {canToggle ? (
            <>
              <p className="mt-1 text-sm text-ink-secondary">Only available workers can be chosen for new jobs.</p>
              <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1 sm:w-80">
                {MANUAL.map((s) => (
                  <button
                    key={s}
                    type="button"
                    aria-pressed={w.status === s}
                    disabled={busy === "availability"}
                    onClick={() => w.status !== s && run("availability", () => workerApi.setWorkerAvailability(w.id, s))}
                    className={`min-h-11 rounded-lg text-sm font-semibold ${w.status === s ? "bg-white text-ink shadow-sm" : "text-ink-secondary"}`}
                  >
                    {s === "AVAILABLE" ? "Available" : "Off duty"}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <p className="mt-1 text-sm text-ink-secondary">This worker is on a job. Availability updates automatically when it ends.</p>
          )}
        </Card>
      )}

      <Card>
        <h2 className="mb-4 font-semibold">Details</h2>
        <WorkerForm categories={categories} initial={w} submitLabel="Save changes" onSubmit={async (body) => {
          const updated = await workerApi.updateWorker(w.id, body);
          setState((s) => ({ ...s, worker: updated }));
          setFeedback({ type: "success", text: "Changes saved." });
        }} />
      </Card>

      <Card>
        <h2 className="font-semibold">Account</h2>
        <div className="mt-3 flex flex-col gap-3 sm:flex-row">
          {w.isActive && (
            <Button
              variant="secondary"
              loading={busy === "reset"}
              onClick={async () => {
                if (!window.confirm(`Create a new password for ${w.fullName}? Their old password will stop working.`)) return;
                const password = await run("reset", () => workerApi.resetWorkerPassword(w.id));
                if (password) setNewPassword(password);
              }}
            >
              Reset password
            </Button>
          )}
          {w.isActive ? (
            <Button
              variant="danger"
              loading={busy === "deactivate"}
              onClick={() =>
                window.confirm(`Deactivate ${w.fullName}? They will not be able to log in or receive jobs.`) &&
                run("deactivate", () => workerApi.deactivateWorker(w.id), "Worker deactivated.")
              }
            >
              Deactivate worker
            </Button>
          ) : (
            <Button loading={busy === "reactivate"} onClick={() => run("reactivate", () => workerApi.reactivateWorker(w.id), "Worker reactivated. They can log in again.")}>
              Reactivate worker
            </Button>
          )}
        </div>
      </Card>
    </div>
  );
}
