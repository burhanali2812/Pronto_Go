import { useEffect, useState } from "react";
import { Link } from "react-router";
import { ArrowRight, ArrowUpRight, BadgeCheck, ChevronRight, Clock, FileQuestion, ShieldCheck, ShieldX } from "lucide-react";
import { useAuth } from "../../context/AuthContext.jsx";
import { listProviders } from "../../services/admin.service.js";
import StatusBadge from "../../components/StatusBadge.jsx";
import Spinner from "../../components/ui/Spinner.jsx";

// Admin overview in the provider-prototype dashboard style. All numbers come from the providers API.
const STATS = [
  { status: "PENDING", label: "Needs review", detail: "Waiting for a decision", icon: Clock, tone: "bg-amber-50 text-amber-600" },
  { status: "APPROVED", label: "Approved", detail: "Can receive requests", icon: BadgeCheck, tone: "bg-emerald-50 text-emerald-600" },
  { status: "REJECTED", label: "Rejected", detail: "Asked to fix details", icon: ShieldX, tone: "bg-red-50 text-red-600" },
  { status: "NOT_SUBMITTED", label: "Not submitted", detail: "Setup not finished", icon: FileQuestion, tone: "bg-page text-ink-secondary ring-1 ring-line" },
];

export default function AdminHomePage() {
  const { user } = useAuth();
  const [counts, setCounts] = useState({});
  const [queue, setQueue] = useState({ status: "loading", items: [] });

  useEffect(() => {
    let on = true;
    for (const { status } of STATS) {
      listProviders({ status, pageSize: 1 })
        .then((d) => on && setCounts((c) => ({ ...c, [status]: d.total })))
        .catch(() => {});
    }
    listProviders({ status: "PENDING", pageSize: 5 })
      .then((d) => on && setQueue({ status: "ready", items: d.items }))
      .catch(() => on && setQueue({ status: "error", items: [] }));
    return () => {
      on = false;
    };
  }, []);

  const pending = counts.PENDING;

  return (
    <>
      <div className="mb-6">
        <p className="text-[10px] font-semibold tracking-[0.17em] text-ink-muted uppercase">Platform at a glance</p>
        <h1 className="mt-1.5 text-[28px] font-bold">Dashboard</h1>
        <p className="mt-1 text-sm text-ink-muted">Keep ProntoGo safe: only verified businesses receive customer requests.</p>
      </div>

      <section className="relative mb-6 overflow-hidden rounded-xl border border-brand-100 bg-brand-50 p-6 sm:p-8">
        <div className="relative z-10 max-w-xl">
          <span className="flex items-center gap-2 text-[10px] font-semibold tracking-[0.16em] text-brand-600 uppercase">
            <span className="h-[5px] w-[5px] rounded-full bg-brand-600" /> Admin console
          </span>
          <h2 className="mt-3.5 text-[26px] font-bold tracking-tight">
            Welcome back, {user.fullName.split(" ")[0]}
            <span className="text-brand-600">.</span>
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
            {pending == null
              ? "Loading the review queue…"
              : pending === 0
                ? "The review queue is empty. Nice work."
                : `${pending} provider${pending === 1 ? " is" : "s are"} waiting for verification.`}
          </p>
          <Link
            to="/admin/providers"
            className="mt-6 inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-brand-600 px-4 text-sm font-semibold text-white hover:bg-brand-700"
          >
            <ShieldCheck aria-hidden="true" className="h-[18px] w-[18px]" /> Open review queue <ArrowRight aria-hidden="true" className="h-4 w-4" />
          </Link>
        </div>
        <div aria-hidden="true" className="absolute top-1/2 right-10 hidden -translate-y-1/2 md:block">
          <div className="absolute -inset-16 rounded-full border border-brand-600/10" />
          <div className="absolute -inset-8 rounded-full border border-brand-600/10" />
          <div className="relative grid h-24 w-24 -rotate-[10deg] place-items-center rounded-[23px] border border-brand-600/10 bg-white text-brand-600 shadow-[0_10px_24px_rgb(37_99_235/0.08)]">
            <ShieldCheck className="h-11 w-11 rotate-[10deg]" strokeWidth={1.5} />
          </div>
        </div>
      </section>

      <div className="stagger mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {STATS.map(({ status, label, detail, icon: Icon, tone }) => (
          <Link
            key={status}
            to={`/admin/providers?status=${status}`}
            className="lift rounded-[9px] border border-line bg-white px-4 py-4 shadow-card hover:border-brand-200"
          >
            <span className="flex items-center justify-between">
              <span className={`grid h-[33px] w-[33px] place-items-center rounded-lg ${tone}`}>
                <Icon aria-hidden="true" className="h-[18px] w-[18px]" />
              </span>
              <ArrowUpRight aria-hidden="true" className="h-4 w-4 text-ink-muted" />
            </span>
            <span className="mt-3.5 block text-[27px] leading-tight font-semibold tracking-tight">{counts[status] ?? "—"}</span>
            <span className="mt-2 block text-xs font-semibold">{label}</span>
            <span className="mt-1 block text-[11px] text-ink-muted">{detail}</span>
          </Link>
        ))}
      </div>

      <section className="overflow-hidden rounded-[10px] border border-line bg-white shadow-card">
        <div className="flex items-center justify-between gap-3 px-5 pt-5 pb-4">
          <div>
            <h2 className="text-sm font-bold">Waiting for review</h2>
            <p className="mt-1 text-xs text-ink-muted">Businesses whose documents need your decision.</p>
          </div>
          <Link to="/admin/providers" className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:underline">
            View all <ArrowUpRight aria-hidden="true" className="h-3.5 w-3.5" />
          </Link>
        </div>
        {queue.status === "loading" && (
          <div className="py-10 text-center text-brand-600">
            <Spinner label="Loading…" />
          </div>
        )}
        {queue.status === "error" && <p className="px-5 pb-5 text-sm text-red-600">Could not load the review queue.</p>}
        {queue.status === "ready" && queue.items.length === 0 && (
          <div className="border-t border-line px-5 py-10 text-center">
            <span className="mx-auto grid h-12 w-12 place-items-center rounded-xl bg-emerald-50 text-emerald-600">
              <BadgeCheck aria-hidden="true" className="h-6 w-6" />
            </span>
            <p className="mt-3 text-sm font-semibold">All caught up</p>
            <p className="mt-1 text-xs text-ink-muted">New verification submissions will appear here.</p>
          </div>
        )}
        {queue.status === "ready" && queue.items.length > 0 && (
          <ul className="divide-y divide-line border-t border-line">
            {queue.items.map((p) => (
              <li key={p.id}>
                <Link to={`/admin/providers/${p.id}`} className="flex items-center gap-3 px-5 py-3.5 hover:bg-page">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand-50 text-xs font-bold text-brand-600">
                    {(p.businessName || p.user.fullName).trim().charAt(0).toUpperCase()}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{p.businessName || "(No business name yet)"}</span>
                    <span className="block truncate text-xs text-ink-muted">
                      {p.user.fullName}
                      {p.city ? ` · ${p.city}` : ""}
                    </span>
                  </span>
                  <StatusBadge status={p.verificationStatus} auto={p.autoApproved} />
                  <ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0 text-ink-muted" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
