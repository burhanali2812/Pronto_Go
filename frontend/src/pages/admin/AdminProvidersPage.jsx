import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { ChevronRight } from "lucide-react";
import { listProviders } from "../../services/admin.service.js";
import { getErrorMessage } from "../../services/api.js";
import Alert from "../../components/ui/Alert.jsx";
import Button from "../../components/ui/Button.jsx";
import Spinner from "../../components/ui/Spinner.jsx";
import StatusBadge from "../../components/StatusBadge.jsx";

const TABS = [
  { value: "PENDING", label: "Needs review" },
  { value: "APPROVED", label: "Approved" },
  { value: "REJECTED", label: "Rejected" },
  { value: "NOT_SUBMITTED", label: "Not submitted" },
];
const PAGE_SIZE = 20;

function failedChecks(checks) {
  if (!checks?.checks) return [];
  return Object.entries(checks.checks).filter(([, c]) => c.status !== "MATCH").map(([k]) => k);
}

export default function AdminProvidersPage() {
  const [params, setParams] = useSearchParams();
  const status = params.get("status") || "PENDING";
  const page = Math.max(1, Number(params.get("page")) || 1);
  const [state, setState] = useState({ status: "loading", data: null, error: "" });

  const load = useCallback(async () => {
    setState((s) => ({ ...s, status: "loading", error: "" }));
    try {
      setState({ status: "ready", data: await listProviders({ status, page, pageSize: PAGE_SIZE }), error: "" });
    } catch (error) {
      setState({ status: "error", data: null, error: getErrorMessage(error) });
    }
  }, [status, page]);

  useEffect(() => {
    load();
  }, [load]);

  const totalPages = state.data ? Math.max(1, Math.ceil(state.data.total / PAGE_SIZE)) : 1;

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Provider verification</h1>

      <div role="tablist" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
        {TABS.map((t) => (
          <button
            key={t.value}
            role="tab"
            aria-selected={status === t.value}
            onClick={() => setParams({ status: t.value })}
            className={`min-h-10 shrink-0 rounded-full px-4 text-sm font-medium ${status === t.value ? "bg-brand-600 text-white" : "border border-line bg-white text-ink-secondary hover:text-ink"}`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {state.status === "loading" && (
        <div className="py-12 text-center text-brand-600">
          <Spinner label="Loading providers…" />
        </div>
      )}
      {state.status === "error" && (
        <div className="space-y-3">
          <Alert type="error">{state.error}</Alert>
          <Button variant="secondary" onClick={load}>
            Try again
          </Button>
        </div>
      )}
      {state.status === "ready" && state.data.items.length === 0 && (
        <p className="py-12 text-center text-ink-muted">No providers in this list.</p>
      )}
      {state.status === "ready" && state.data.items.length > 0 && (
        <>
          <ul className="space-y-2">
            {state.data.items.map((p) => {
              const failed = failedChecks(p.verificationChecks);
              return (
                <li key={p.id}>
                  <Link
                    to={`/admin/providers/${p.id}`}
                    className="flex items-center gap-3 rounded-xl border border-line bg-white p-4 hover:border-slate-300"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate font-semibold">{p.businessName || "(No business name yet)"}</p>
                        <StatusBadge status={p.verificationStatus} auto={p.autoApproved} />
                      </div>
                      <p className="mt-0.5 truncate text-sm text-ink-secondary">
                        {p.user.fullName} · {p.user.email || p.user.phone}
                        {p.city ? ` · ${p.city}` : ""}
                      </p>
                      {failed.length > 0 && (
                        <p className="mt-1 text-xs text-red-600">Checks not passed: {failed.join(", ")}</p>
                      )}
                    </div>
                    <ChevronRight aria-hidden="true" className="h-5 w-5 shrink-0 text-ink-muted" />
                  </Link>
                </li>
              );
            })}
          </ul>
          {totalPages > 1 && (
            <div className="flex items-center justify-between gap-3">
              <Button variant="secondary" disabled={page <= 1} onClick={() => setParams({ status, page: String(page - 1) })}>
                Previous
              </Button>
              <span className="text-sm text-ink-secondary">
                Page {page} of {totalPages}
              </span>
              <Button variant="secondary" disabled={page >= totalPages} onClick={() => setParams({ status, page: String(page + 1) })}>
                Next
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
