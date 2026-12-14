import { useState } from "react";
import { Link } from "react-router";
import { CheckCircle2, KeyRound, ShieldCheck, UserPlus } from "lucide-react";
import { useAuth } from "../../../context/AuthContext.jsx";
import { createWorker } from "../../../services/worker.service.js";
import Card from "../../../components/ui/Card.jsx";
import CredentialsCard from "../../../components/CredentialsCard.jsx";
import WorkerForm from "./WorkerForm.jsx";
import PageHeader from "../../../components/ui/PageHeader.jsx";

export default function AddWorkerPage() {
  const { provider } = useAuth();
  const [created, setCreated] = useState(null); // { worker, temporaryPassword }
  const [formKey, setFormKey] = useState(0);

  return (
    <div className="max-w-5xl">
      <PageHeader
        back={{ to: "/provider/workers", label: "Workers" }}
        icon={created ? CheckCircle2 : UserPlus}
        title={created ? "Worker added" : "Add a worker"}
        subtitle={created ? "Share these login details with the worker." : "Create a simple login for someone on your team."}
      />

      {created ? (
        <div className="max-w-2xl space-y-4">
          <CredentialsCard name={created.worker.fullName} phone={created.worker.phone} password={created.temporaryPassword} />
          <div className="flex flex-col gap-3 sm:flex-row">
            <Link to="/provider/workers" className="inline-flex min-h-11 items-center justify-center rounded-full bg-brand-600 px-5 shadow-brand transition-all hover:-translate-y-px text-sm font-semibold text-white hover:bg-brand-700 dark:hover:bg-brand-500">
              Done
            </Link>
            <button
              type="button"
              onClick={() => {
                setCreated(null);
                setFormKey((k) => k + 1);
              }}
              className="inline-flex min-h-11 items-center justify-center rounded-full border border-line/80 bg-surface px-5 text-sm font-semibold transition-colors hover:bg-brand-50 hover:text-brand-700"
            >
              Add another worker
            </button>
          </div>
        </div>
      ) : (
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
          <Card>
            <WorkerForm key={formKey} categories={provider.categories} submitLabel="Add worker" onSubmit={async (body) => setCreated(await createWorker(body))} />
          </Card>
          <aside className="rounded-3xl border border-line/70 bg-surface p-5 shadow-card">
            <h2 className="text-sm font-semibold">How worker logins work</h2>
            <ul className="mt-3 space-y-3 text-sm text-ink-secondary">
              <li className="flex gap-2.5">
                <KeyRound aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
                We create a password for the worker. You share it with them once.
              </li>
              <li className="flex gap-2.5">
                <ShieldCheck aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
                Workers see only the jobs you send them.
              </li>
              <li className="flex gap-2.5">
                <CheckCircle2 aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
                You can reset the password or deactivate them any time.
              </li>
            </ul>
          </aside>
        </div>
      )}
    </div>
  );
}
