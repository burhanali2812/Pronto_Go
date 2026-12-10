import { useState } from "react";
import { Link } from "react-router";
import { ArrowLeft } from "lucide-react";
import { useAuth } from "../../../context/AuthContext.jsx";
import { createWorker } from "../../../services/worker.service.js";
import Card from "../../../components/ui/Card.jsx";
import CredentialsCard from "../../../components/CredentialsCard.jsx";
import WorkerForm from "./WorkerForm.jsx";

export default function AddWorkerPage() {
  const { provider } = useAuth();
  const [created, setCreated] = useState(null); // { worker, temporaryPassword }
  const [formKey, setFormKey] = useState(0);

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <Link to="/provider/workers" className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-ink-secondary hover:text-ink">
        <ArrowLeft aria-hidden="true" className="h-4 w-4" /> Workers
      </Link>
      <h1 className="text-2xl font-bold tracking-tight">{created ? "Worker added" : "Add a worker"}</h1>

      {created ? (
        <div className="space-y-4">
          <CredentialsCard name={created.worker.fullName} phone={created.worker.phone} password={created.temporaryPassword} />
          <div className="flex flex-col gap-3 sm:flex-row">
            <Link to="/provider/workers" className="inline-flex min-h-11 items-center justify-center rounded-lg bg-brand-600 px-5 text-sm font-semibold text-white hover:bg-brand-700">
              Done
            </Link>
            <button
              type="button"
              onClick={() => {
                setCreated(null);
                setFormKey((k) => k + 1);
              }}
              className="inline-flex min-h-11 items-center justify-center rounded-lg border border-line bg-white px-5 text-sm font-semibold hover:bg-slate-50"
            >
              Add another worker
            </button>
          </div>
        </div>
      ) : (
        <Card>
          <WorkerForm key={formKey} categories={provider.categories} submitLabel="Add worker" onSubmit={async (body) => setCreated(await createWorker(body))} />
        </Card>
      )}
    </div>
  );
}
