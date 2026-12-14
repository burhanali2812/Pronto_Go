import { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { AlertTriangle, ChevronRight, ShieldCheck } from "lucide-react";
import { listProviders } from "../../services/admin.service.js";
import { getErrorMessage } from "../../services/api.js";
import Alert from "../../components/ui/Alert.jsx";
import Button from "../../components/ui/Button.jsx";
import StatusBadge from "../../components/StatusBadge.jsx";
import PageHeader from "../../components/ui/PageHeader.jsx";
import EmptyState from "../../components/ui/EmptyState.jsx";
import Segmented from "../../components/ui/Segmented.jsx";
import { ListSkeleton } from "../../components/ui/PageSkeleton.jsx";
import { formatPhone } from "../../utils/phone.js";

const CHECK_LABELS = { name: "Name", cnicNumber: "CNIC number", address: "Address" };
const initials = (name = "") =>
  name
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

const TABS = [
  { value: "PENDING", label: "Needs review" },
  { value: "APPROVED", label: "Approved" },
  { value: "REJECTED", label: "Rejected" },
  { value: "NOT_SUBMITTED", label: "Not submitted" },
];
const PAGE_SIZE = 20;

function failedChecks(checks) {
  if (!checks?.checks) return [];
  return Object.entries(checks.checks).filter(([, c]) => c.status !== "MATCH").map(([k]) => CHECK_LABELS[k] ?? k);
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
    <div className="max-w-6xl space-y-4">
      <PageHeader
        className="!mb-2"
        icon={ShieldCheck}
        title="Provider verification"
        subtitle="Check documents and approve businesses before they can receive requests."
      />

      <Segmented label="Verification status" value={status} onChange={(v) => setParams({ status: v })} options={TABS} />

      {state.status === "loading" && (
          <ListSkeleton label="Loading providers…" />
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
        <EmptyState
          icon={ShieldCheck}
          title={status === "PENDING" ? "All caught up" : "No providers in this list"}
          text={status === "PENDING" ? "No businesses are waiting for review right now." : "Providers appear here when their verification reaches this status."}
        />
      )}
      {state.status === "ready" && state.data.items.length > 0 && (
        <>
          <div className="overflow-hidden rounded-3xl border border-line/70 bg-surface shadow-card">
            <div className="hidden grid-cols-[minmax(0,1.4fr)_minmax(0,1.2fr)_minmax(0,0.7fr)_minmax(0,1fr)_20px] gap-4 border-b border-line bg-page px-5 py-2.5 text-[11px] font-semibold tracking-wide text-ink-muted uppercase md:grid">
              <span>Business</span>
              <span>Owner</span>
              <span>City</span>
              <span>Checks</span>
              <span />
            </div>
            <ul>
              {state.data.items.map((p) => {
                const failed = failedChecks(p.verificationChecks);
                return (
                  <li key={p.id} className="border-b border-line last:border-b-0">
                    <Link
                      to={`/admin/providers/${p.id}`}
                      className="flex items-center gap-3 px-4 py-4 transition-colors hover:bg-page sm:px-5 md:grid md:grid-cols-[minmax(0,1.4fr)_minmax(0,1.2fr)_minmax(0,0.7fr)_minmax(0,1fr)_20px] md:gap-4"
                    >
                      <span className="flex min-w-0 flex-1 items-center gap-3">
                        <span aria-hidden="true" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-tone-blue text-xs font-bold text-brand-700">
                          {initials(p.businessName || p.user.fullName)}
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate font-semibold">{p.businessName || "(No business name yet)"}</span>
                          <span className="mt-1 block">
                            <StatusBadge status={p.verificationStatus} auto={p.autoApproved} />
                          </span>
                          <span className="mt-1 block truncate text-xs text-ink-muted md:hidden">
                            {p.user.fullName}
                            {p.city ? ` · ${p.city}` : ""}
                          </span>
                          {failed.length > 0 && <span className="mt-1 block text-xs text-red-600 md:hidden">Not matched: {failed.join(", ")}</span>}
                        </span>
                      </span>
                      <span className="hidden min-w-0 md:block">
                        <span className="block truncate text-sm font-medium">{p.user.fullName}</span>
                        <span className="block truncate text-xs text-ink-muted">{p.user.email || formatPhone(p.user.phone)}</span>
                      </span>
                      <span className="hidden truncate text-sm text-ink-secondary md:block">{p.city || "—"}</span>
                      <span className="hidden min-w-0 md:block">
                        {failed.length > 0 ? (
                          <span className="inline-flex items-start gap-1.5 text-xs text-red-600">
                            <AlertTriangle aria-hidden="true" className="mt-px h-3.5 w-3.5 shrink-0" /> {failed.join(", ")}
                          </span>
                        ) : p.verificationChecks?.checks ? (
                          <span className="text-xs font-medium text-teal">All matched</span>
                        ) : (
                          <span className="text-xs text-ink-muted">—</span>
                        )}
                      </span>
                      <ChevronRight aria-hidden="true" className="h-5 w-5 shrink-0 text-ink-muted" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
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
