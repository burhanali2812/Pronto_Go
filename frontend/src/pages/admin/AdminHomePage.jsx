import { useEffect, useState } from "react";
import { Link } from "react-router";
import { ArrowUpRight, BadgeCheck, ChevronRight, Clock, FileQuestion, ShieldCheck, ShieldX } from "lucide-react";
import { useAuth } from "../../context/AuthContext.jsx";
import { listProviders } from "../../services/admin.service.js";
import StatusBadge from "../../components/StatusBadge.jsx";
import Spinner from "../../components/ui/Spinner.jsx";

// Admin overview in the provider-prototype dashboard style. All numbers come from the providers API.
const STATS = [
  { status: "PENDING", label: "Needs review", detail: "Waiting for a decision", icon: Clock, tone: "bg-tone-peach text-peach-ink" },
  { status: "APPROVED", label: "Approved", detail: "Can receive requests", icon: BadgeCheck, tone: "bg-tone-blue text-teal" },
  { status: "REJECTED", label: "Rejected", detail: "Asked to fix details", icon: ShieldX, tone: "bg-red-50 text-red-600" },
  { status: "NOT_SUBMITTED", label: "Not submitted", detail: "Setup not finished", icon: FileQuestion, tone: "bg-tone-lavender text-lilac-ink" },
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
        <p className="inline-flex items-center gap-2 text-xs font-bold tracking-[0.14em] text-ink-secondary uppercase">
          <span aria-hidden="true" className="h-2 w-2 rounded-full bg-brand-500" /> Platform at a glance
        </p>
        <h1 className="mt-2 text-[30px] font-extrabold tracking-tight sm:text-[38px]">Dashboard</h1>
        <p className="mt-1 text-sm text-ink-secondary sm:text-base">Keep ProntoGo safe: only verified businesses receive customer requests.</p>
      </div>

      <section className="bg-hero relative mb-6 overflow-hidden rounded-3xl p-6 text-white shadow-lift sm:p-8">
        <div aria-hidden="true" className="bg-grid pointer-events-none absolute inset-0" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-24 left-1/3 h-60 w-60 rounded-full bg-sky/35 blur-3xl motion-safe:animate-float-slow" />
        <div className="relative z-10 max-w-xl">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/12 px-3 py-1 text-[10px] font-bold tracking-[0.14em] text-white uppercase ring-1 ring-white/20">
            <span className="h-2 w-2 rounded-full bg-lime" /> Admin console
          </span>
          <h2 className="mt-4 text-[28px] leading-tight font-extrabold tracking-tight sm:text-[34px]">
            Welcome back, {user.fullName.split(" ")[0]}
            <span className="text-lime">.</span>
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-white/75">
            {pending == null
              ? "Loading the review queue…"
              : pending === 0
                ? "The review queue is empty. Nice work."
                : `${pending} provider${pending === 1 ? " is" : "s are"} waiting for verification.`}
          </p>
          <Link
            to="/admin/providers"
            className="group mt-6 inline-flex min-h-11 items-center gap-3 rounded-full bg-white py-1.5 pr-1.5 pl-5 text-sm font-bold text-navy-900 shadow-lift transition-all hover:-translate-y-0.5"
          >
            Open review queue
            <span className="grid h-8 w-8 place-items-center rounded-full bg-brand-gradient text-white transition-transform group-hover:rotate-45">
              <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
            </span>
          </Link>
        </div>
        <div aria-hidden="true" className="absolute top-1/2 right-10 hidden -translate-y-1/2 md:block">
          <div className="absolute -inset-16 rounded-full border border-white/10" />
          <div className="absolute -inset-8 rounded-full border border-white/15" />
          <div className="relative grid h-24 w-24 -rotate-[10deg] place-items-center rounded-[26px] bg-white text-brand-600 shadow-lift motion-safe:animate-float">
            <ShieldCheck className="h-11 w-11 rotate-[10deg]" strokeWidth={1.5} />
          </div>
        </div>
      </section>

      <div className="stagger mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {STATS.map(({ status, label, detail, icon: Icon, tone }) => (
          <Link
            key={status}
            to={`/admin/providers?status=${status}`}
            className="lift group relative overflow-hidden rounded-3xl border border-line/70 bg-surface p-5 shadow-card"
          >
            <span className="flex items-center justify-between">
              <span className={`grid h-10 w-10 place-items-center rounded-full ${tone}`}>
                <Icon aria-hidden="true" className="h-[18px] w-[18px]" />
              </span>
              <span className="grid h-8 w-8 place-items-center rounded-full bg-page text-ink transition-all group-hover:rotate-45 group-hover:bg-navy-900 group-hover:text-white">
                <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
              </span>
            </span>
            <span className="mt-4 block text-[34px] leading-none font-extrabold tracking-tight tabular-nums">{counts[status] ?? "—"}</span>
            <span className="mt-2.5 block text-sm font-bold">{label}</span>
            <span className="mt-0.5 block text-xs text-ink-muted">{detail}</span>
          </Link>
        ))}
      </div>

      <section className="overflow-hidden rounded-3xl border border-line/70 bg-surface shadow-card">
        <div className="flex items-center justify-between gap-3 px-5 pt-5 pb-4">
          <div>
            <h2 className="flex items-center gap-2 text-base font-extrabold tracking-tight">
              <span aria-hidden="true" className="h-2 w-2 rounded-full bg-sky" /> Waiting for review
            </h2>
            <p className="mt-1 text-xs text-ink-muted">Businesses whose documents need your decision.</p>
          </div>
          <Link to="/admin/providers" className="inline-flex min-h-9 items-center gap-1 rounded-full bg-page px-3.5 text-xs font-semibold text-ink transition-colors hover:bg-brand-50 hover:text-brand-700">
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
            <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-tone-blue text-teal">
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
                <Link to={`/admin/providers/${p.id}`} className="flex items-center gap-3 px-5 py-3.5 transition-colors hover:bg-brand-50/60">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-brand-gradient text-xs font-bold text-white">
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
