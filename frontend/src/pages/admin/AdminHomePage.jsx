import { useEffect, useState } from "react";
import { Link } from "react-router";
import { ShieldCheck } from "lucide-react";
import { useAuth } from "../../context/AuthContext.jsx";
import { listProviders } from "../../services/admin.service.js";
import Card from "../../components/ui/Card.jsx";

export default function AdminHomePage() {
  const { user } = useAuth();
  const [pending, setPending] = useState(null); // null = loading/unknown

  useEffect(() => {
    listProviders({ status: "PENDING", pageSize: 1 })
      .then((d) => setPending(d.total))
      .catch(() => setPending(undefined));
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Admin</h1>
        <p className="mt-1 text-ink-secondary">Signed in as {user.fullName}</p>
      </div>
      <Card>
        <div className="flex items-start gap-4">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600">
            <ShieldCheck aria-hidden="true" className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="font-semibold">Provider verification</h2>
            <p className="mt-1 text-sm text-ink-secondary">
              {pending === null && "Checking…"}
              {pending === undefined && "Could not load the review queue."}
              {typeof pending === "number" && (pending === 0 ? "No providers waiting for review." : `${pending} provider${pending === 1 ? "" : "s"} waiting for review.`)}
            </p>
            <Link to="/admin/providers" className="mt-3 inline-flex min-h-11 items-center rounded-lg bg-brand-600 px-4 text-sm font-semibold text-white hover:bg-brand-700">
              Open review queue
            </Link>
          </div>
        </div>
      </Card>
    </div>
  );
}
