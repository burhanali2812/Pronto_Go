import { useCallback, useEffect, useState } from "react";
import { useParams } from "react-router";
import { HardHat, Phone } from "lucide-react";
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
import PageHeader from "../../../components/ui/PageHeader.jsx";
import Segmented from "../../../components/ui/Segmented.jsx";
import { formatPhone } from "../../../utils/phone.js";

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
    <div className="max-w-6xl">
      <PageHeader
        back={{ to: "/provider/workers", label: "Workers" }}
        icon={HardHat}
        title={w.fullName}
        badge={<WorkerStatusBadge status={w.status} isActive={w.isActive} />}
        subtitle={
          <span className="inline-flex items-center gap-1">
            <Phone aria-hidden="true" className="h-3.5 w-3.5" /> {formatPhone(w.phone)} · logs in with this phone number
          </span>
        }
      />

      <div className="space-y-4">
        <Alert type={feedback.type || "info"}>{feedback.text}</Alert>
        {newPassword && <CredentialsCard name={w.fullName} phone={w.phone} password={newPassword} />}
      </div>

      <div className="mt-4 grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
      <aside className="space-y-5 xl:sticky xl:top-24 xl:order-2">
      {w.isActive && (
        <Card>
          <h2 className="font-semibold">Availability</h2>
          {canToggle ? (
            <>
              <p className="mt-1 text-sm text-ink-secondary">Only available workers can be chosen for new jobs.</p>
              <Segmented
                label="Availability"
                className="mt-3"
                value={w.status}
                onChange={(s) => busy !== "availability" && w.status !== s && run("availability", () => workerApi.setWorkerAvailability(w.id, s))}
                options={[
                  { value: "AVAILABLE", label: "Available" },
                  { value: "OFFLINE", label: "Off duty" },
                ]}
              />
            </>
          ) : (
            <p className="mt-1 text-sm text-ink-secondary">This worker is on a job. Availability updates automatically when it ends.</p>
          )}
        </Card>
      )}
      <Card>
        <h2 className="font-semibold">Account</h2>
        <p className="mt-1 text-sm text-ink-secondary">Reset the password if the worker forgets it. Deactivate to stop logins and new jobs.</p>
        <div className="mt-4 flex flex-col gap-2">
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
      </aside>

      <div className="min-w-0 xl:order-1">
      <Card>
        <h2 className="mb-4 font-semibold">Details</h2>
        <WorkerForm categories={categories} initial={w} submitLabel="Save changes" onSubmit={async (body) => {
          const updated = await workerApi.updateWorker(w.id, body);
          setState((s) => ({ ...s, worker: updated }));
          setFeedback({ type: "success", text: "Changes saved." });
        }} />
      </Card>

      </div>
      </div>
    </div>
  );
}
