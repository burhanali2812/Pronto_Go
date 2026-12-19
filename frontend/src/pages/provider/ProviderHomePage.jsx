import { useEffect, useState } from "react";
import { Link } from "react-router";
import { ArrowUpRight, BadgeCheck, Briefcase, CalendarDays, CircleCheck, Clock, FileWarning, Inbox, MapPin, ShieldAlert, ShieldCheck, Store, Users, Wrench } from "lucide-react";
import { useAuth } from "../../context/AuthContext.jsx";
import Card from "../../components/ui/Card.jsx";
import CategoryIcon from "../../components/CategoryIcon.jsx";
import Alert from "../../components/ui/Alert.jsx";
import { listWorkers, setProviderOnline } from "../../services/worker.service.js";
import { listIncomingRequests } from "../../services/provider.service.js";
import { listProviderJobs } from "../../services/job.service.js";
import { getErrorMessage } from "../../services/api.js";
import { HERO_PHOTOS } from "../../utils/servicePhotos.js";
import { peek, subscribe } from "../../utils/cache.js";
import { useVerificationUpdates } from "../../hooks/useVerificationUpdates.js";

const VERIFICATION = {
  NOT_SUBMITTED: { icon: FileWarning, tone: "bg-peach text-peach-ink", title: "Not verified yet", text: "Finish setup to start receiving customer requests." },
  PENDING: { icon: Clock, tone: "bg-lilac text-lilac-ink", title: "Under review", text: "An admin is reviewing your documents." },
  CHECKING: { icon: Clock, tone: "bg-lilac text-lilac-ink", title: "Checking your documents", text: "We are reading your documents. This usually takes 1–2 minutes." },
  APPROVED: { icon: BadgeCheck, tone: "bg-sky-50 text-teal", title: "Verified business", text: "You can receive eligible customer requests." },
  REJECTED: { icon: ShieldAlert, tone: "bg-red-50 text-red-700", title: "Verification rejected", text: "Check the reason below, fix your details and resubmit." },
};

function SetupCard({ setup }) {
  const steps = [
    { label: "Business details", done: setup.businessComplete },
    { label: "Verification documents", done: setup.documentsComplete && setup.submitted },
  ];
  const doneCount = steps.filter((s) => s.done).length;
  return (
    <Card className="border-brand-100 bg-brand-50">
      <h2 className="font-bold">Complete your profile</h2>
      <p className="mt-1 text-sm text-ink-secondary">{doneCount} of 2 steps done</p>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-surface" aria-hidden="true">
        <div className="h-full rounded-full bg-brand-gradient transition-all duration-500" style={{ width: `${(doneCount / 2) * 100}%` }} />
      </div>
      <ul className="mt-3 space-y-1 text-sm">
        {steps.map((s) => (
          <li key={s.label} className={s.done ? "text-teal" : "text-ink-secondary"}>
            {s.done ? "✓" : "○"} {s.label}
          </li>
        ))}
      </ul>
      <Link to="/provider/setup" className="mt-4 inline-flex min-h-11 w-full items-center justify-center rounded-full bg-navy-900 px-5 text-sm font-semibold text-white shadow-lift transition-all hover:-translate-y-px hover:bg-navy-800 sm:w-auto">
        Continue setup
      </Link>
    </Card>
  );
}

// "Online" means the business accepts new requests. It is separate from each worker's availability.
function OnlineCard({ provider, onChange }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const approved = provider.verificationStatus === "APPROVED";

  async function toggle() {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const { provider: updated, availableWorkers } = await setProviderOnline(!provider.isOnline);
      onChange(updated);
      if (updated.isOnline && availableWorkers === 0) {
        setNotice("You are online, but no worker is available. Mark at least one worker as available to send offers.");
      }
    } catch (e) {
      setError(getErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <h2 className="flex items-center gap-2 font-bold">
            <span aria-hidden="true" className={`relative h-2.5 w-2.5 rounded-full ${provider.isOnline ? "bg-lime ring-4 ring-lime/30" : "bg-ink-muted/50"}`} />
            {provider.isOnline ? "You are online" : "You are offline"}
          </h2>
          <p className="mt-1 text-sm text-ink-secondary">
            {!approved
              ? "You can go online after your business is verified."
              : provider.isOnline
                ? "You will receive new customer requests in your area."
                : "Go online to start receiving customer requests."}
          </p>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={provider.isOnline}
          aria-label="Receive customer requests"
          disabled={busy || (!approved && !provider.isOnline)}
          onClick={toggle}
          className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${provider.isOnline ? "bg-navy-900" : "bg-line"}`}
        >
          <span className={`inline-block h-6 w-6 rounded-full shadow transition-transform duration-300 ${provider.isOnline ? "translate-x-7 bg-lime" : "translate-x-1 bg-white"}`} />
        </button>
      </div>
      {provider.suspendedUntil && (
        <p role="status" className="mt-3 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-800">
          Your business is suspended until {new Date(provider.suspendedUntil).toLocaleDateString("en-PK", { day: "numeric", month: "short" })} because of repeated cancellations.{" "}
          <Link to="/provider/penalties" className="font-semibold underline">See penalties</Link>
        </p>
      )}
      <Alert type="error" className="mt-3">{error}</Alert>
      {error && /penalt|suspend/i.test(error) && (
        <Link to="/provider/penalties" className="mt-2 inline-block text-sm font-semibold text-brand-600 hover:underline">
          See your penalties and dues
        </Link>
      )}
      <Alert type="info" className="mt-3">{notice}</Alert>
    </Card>
  );
}

const QUICK = [
  { to: "/provider/requests", icon: Inbox, tone: "bg-tone-lavender", title: "Review requests", text: "See what customers need" },
  { to: "/provider/workers", icon: Users, tone: "bg-tone-blue", title: "Manage workers", text: "Check team availability" },
  { to: "/provider/jobs", icon: Briefcase, tone: "bg-tone-peach", title: "Track jobs", text: "Follow every assignment" },
  { to: "/provider/shop", icon: Store, tone: "bg-tone-yellow", title: "Manage shop", text: "Update your catalog" },
];

function Stat({ label, value, detail, icon: Icon, tone }) {
  return (
    <div className="lift relative overflow-hidden rounded-3xl border border-line/70 bg-surface p-5 shadow-card">
      <span aria-hidden="true" className={`absolute -top-10 -right-10 h-28 w-28 rounded-full opacity-60 ${tone}`} />
      <span className={`relative grid h-10 w-10 place-items-center rounded-full ${tone}`}>
        <Icon aria-hidden="true" className="h-5 w-5" />
      </span>
      <span className="relative mt-4 block text-[34px] leading-none font-extrabold tracking-tight tabular-nums">{value ?? "—"}</span>
      <span className="mt-2.5 block text-sm font-bold">{label}</span>
      <span className="mt-0.5 block text-xs text-ink-muted">{detail}</span>
    </div>
  );
}

// Live counts for the stat cards. A count that cannot be loaded (e.g. before approval) shows a dash.
function useCounts() {
  const [counts, setCounts] = useState(() => {
    const c = {};
    const incoming = peek("incoming");
    const jobs = peek("provider-jobs:active");
    const workers = peek("workers")?.filter((w) => w.isActive);
    if (incoming) c.requests = incoming.requests.length;
    if (jobs) c.jobs = jobs.length;
    if (workers) Object.assign(c, { workers: workers.length, available: workers.filter((w) => w.status === "AVAILABLE").length });
    return c;
  });
  useEffect(() => {
    let on = true;
    const settle = (key, promise) => promise.then((v) => on && setCounts((c) => ({ ...c, [key]: v }))).catch(() => {});
    // The sidebar badge keeps this list live; follow it so both always agree.
    const unsubscribe = subscribe("incoming", () => {
      const incoming = peek("incoming");
      if (incoming) setCounts((c) => ({ ...c, requests: incoming.requests.length }));
    });
    listIncomingRequests().catch(() => {});
    settle("jobs", listProviderJobs("active").then((j) => j.length));
    listWorkers()
      .then((ws) => {
        if (!on) return;
        const active = ws.filter((w) => w.isActive);
        setCounts((c) => ({ ...c, workers: active.length, available: active.filter((w) => w.status === "AVAILABLE").length }));
      })
      .catch(() => {});
    return () => {
      on = false;
      unsubscribe();
    };
  }, []);
  return counts;
}

export default function ProviderHomePage() {
  const { user, provider, setSession } = useAuth();
  const counts = useCounts();
  useVerificationUpdates();
  const v = provider.verificationChecking ? VERIFICATION.CHECKING : (VERIFICATION[provider.verificationStatus] ?? VERIFICATION.NOT_SUBMITTED);
  const Icon = v.icon;
  const needsSetup = provider.verificationStatus === "NOT_SUBMITTED" || provider.verificationStatus === "REJECTED";
  const today = new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric", year: "numeric" });

  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="inline-flex items-center gap-2 text-xs font-bold tracking-[0.14em] text-ink-secondary uppercase">
            <span aria-hidden="true" className="h-2 w-2 rounded-full bg-brand-500" /> Your workspace at a glance
          </p>
          <h1 className="mt-2 text-[30px] font-extrabold tracking-tight sm:text-[38px]">Dashboard</h1>
          <p className="mt-1 text-sm text-ink-secondary sm:text-base">Your requests, team and jobs — all in one place.</p>
        </div>
        <span className="hidden items-center gap-2 rounded-full border border-line/70 bg-surface px-4 py-2 text-xs font-semibold text-ink-secondary shadow-card sm:flex">
          <CalendarDays aria-hidden="true" className="h-4 w-4" /> {today}
        </span>
      </div>

      <section className="bg-hero relative mb-6 flex min-h-[240px] overflow-hidden rounded-3xl p-6 text-white shadow-lift sm:p-8">
        <div aria-hidden="true" className="bg-grid pointer-events-none absolute inset-0" />
        <div aria-hidden="true" className="pointer-events-none absolute -bottom-24 left-1/4 h-60 w-60 rounded-full bg-sky/35 blur-3xl motion-safe:animate-float-slow" />
        <div className="relative z-10 flex-1">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/12 px-3 py-1 text-[10px] font-bold tracking-[0.14em] text-white uppercase ring-1 ring-white/20">
            <span className="h-2 w-2 rounded-full bg-lime" /> Your day, simplified
          </span>
          <h2 className="mt-4 text-[28px] leading-tight font-extrabold tracking-tight sm:text-[34px]">
            Welcome back, {user.fullName.split(" ")[0]}
            <span className="text-lime">.</span>
          </h2>
          <p className="mt-2 max-w-lg text-sm leading-relaxed text-white/75">
            {provider.businessName ? `${provider.businessName} · ` : ""}
            {counts.requests != null
              ? `You have ${counts.requests} request${counts.requests === 1 ? "" : "s"} to review.`
              : "Finish setup and go online to receive customer requests."}{" "}
            Pick a request, choose a worker, then send your offer.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link to="/provider/requests" className="group inline-flex min-h-11 items-center gap-3 rounded-full bg-white py-1.5 pr-1.5 pl-5 text-sm font-bold text-navy-900 shadow-lift transition-all hover:-translate-y-0.5">
              Review requests
              <span className="grid h-8 w-8 place-items-center rounded-full bg-brand-gradient text-white transition-transform group-hover:rotate-45">
                <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
              </span>
            </Link>
            <Link to="/provider/workers" className="inline-flex min-h-11 items-center gap-2 rounded-full bg-white/12 px-5 text-sm font-semibold text-white ring-1 ring-white/25 backdrop-blur-md transition-colors hover:bg-white/20">
              <Users aria-hidden="true" className="h-[18px] w-[18px] text-lime" /> My workers
            </Link>
          </div>
        </div>
        <div aria-hidden="true" className="relative -m-8 hidden w-[310px] shrink-0 md:block">
          <div className="absolute top-[-20px] left-[19px] h-[280px] w-[280px] rounded-full border border-white/10" />
          <div className="absolute top-[15px] left-[54px] h-[210px] w-[210px] rounded-full border border-white/15" />
          <div className="absolute top-[40px] left-[84px] h-[150px] w-[150px] overflow-hidden rounded-full border-[5px] border-white/90 bg-white shadow-lift">
            <img src={HERO_PHOTOS.worker} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
          </div>
          <div className="absolute top-[22px] left-[196px] grid h-11 w-11 -rotate-[10deg] place-items-center rounded-2xl bg-lime text-lime-ink shadow-card motion-safe:animate-float">
            <Wrench className="h-5 w-5" />
          </div>
          <div className="absolute top-[96px] right-[18px] grid h-12 w-12 rotate-12 motion-safe:animate-float-slow place-items-center rounded-2xl bg-white text-teal shadow-card">
            <CircleCheck className="h-6 w-6" />
          </div>
          <div className="absolute top-[125px] left-[40px] grid h-12 w-12 -rotate-[9deg] motion-safe:animate-float place-items-center rounded-2xl bg-peach text-peach-ink shadow-card">
            <Users className="h-6 w-6" />
          </div>
          <div className="absolute top-[195px] left-[56px] flex items-center gap-2.5 rounded-full bg-surface py-2 pr-4 pl-2.5 text-ink shadow-card">
            <ShieldCheck className="h-5 w-5 text-teal" />
            <div>
              <strong className="block text-[11px]">Great service. Every time.</strong>
              <small className="text-[10px] text-ink-muted">Your skills, their peace of mind.</small>
            </div>
          </div>
        </div>
      </section>

      <section aria-label="Quick actions">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-lg font-extrabold tracking-tight">
            <span aria-hidden="true" className="h-2 w-2 rounded-full bg-sky" /> What would you like to do?
          </h2>
          <span className="hidden text-xs text-ink-muted sm:inline">Your everyday shortcuts</span>
        </div>
        <div className="stagger grid grid-cols-2 gap-3 xl:grid-cols-4">
          {QUICK.map(({ to, icon: QIcon, tone, title, text }) => (
            <Link key={to} to={to} className={`group flex min-h-[96px] flex-col items-start gap-3 rounded-3xl px-4 py-4 transition-all duration-300 hover:-translate-y-1 hover:shadow-lift sm:flex-row sm:items-center ${tone}`}>
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-surface text-brand-600 shadow-card transition-colors group-hover:bg-navy-900 group-hover:text-white">
                <QIcon aria-hidden="true" className="h-[22px] w-[22px]" />
              </span>
              <span className="min-w-0">
                <strong className="block text-sm font-bold">{title}</strong>
                <small className="mt-0.5 block text-xs text-ink-secondary">{text}</small>
              </span>
              <span className="ml-auto hidden h-8 w-8 shrink-0 place-items-center rounded-full bg-surface/70 text-ink transition-transform group-hover:rotate-45 sm:grid">
                <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
              </span>
            </Link>
          ))}
        </div>
      </section>

      <div className="stagger my-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Incoming requests" value={counts.requests} detail="Waiting for your review" icon={Inbox} tone="bg-tone-lavender text-brand-600" />
        <Stat label="Active jobs" value={counts.jobs} detail="Currently in progress" icon={Briefcase} tone="bg-tone-blue text-teal" />
        <Stat label="Available workers" value={counts.available} detail="Ready to take a job" icon={CircleCheck} tone="bg-tone-yellow text-peach-ink" />
        <Stat label="Team size" value={counts.workers} detail="Active workers" icon={Users} tone="bg-tone-peach text-peach-ink" />
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0 space-y-5">
          <OnlineCard provider={provider} onChange={(updated) => setSession((s) => ({ ...s, provider: updated }))} />

          {provider.setup.businessComplete && (
            <Card>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="font-bold">Services and area</h2>
                  <p className="mt-1 flex items-center gap-1 text-sm text-ink-secondary">
                    <MapPin aria-hidden="true" className="h-4 w-4 shrink-0" />
                    <span className="truncate">{[provider.addressLine, provider.city].filter(Boolean).join(", ")}</span>
                  </p>
                  <p className="mt-0.5 text-sm text-ink-secondary">Travels up to {provider.coverageRadiusKm} km</p>
                </div>
                <Link to="/provider/setup?step=business" className="inline-flex min-h-10 items-center rounded-full border border-line/80 px-4 text-sm font-semibold transition-colors hover:bg-brand-50 hover:text-brand-700">
                  Edit
                </Link>
              </div>
              <ul className="mt-3 flex flex-wrap gap-2">
                {provider.categories.map((c) => (
                  <li key={c.id} className="inline-flex items-center gap-1.5 rounded-full bg-tone-lavender px-3 py-1.5 text-xs font-semibold text-lilac-ink">
                    <CategoryIcon name={c.icon} className="h-3.5 w-3.5" /> {c.name}
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>

        <aside className="space-y-5">
          {needsSetup && <SetupCard setup={provider.setup} />}
          <Card>
            <div className="flex items-start gap-3">
              <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl ${v.tone}`}>
                <Icon aria-hidden="true" className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <h2 className="text-sm font-bold">{v.title}</h2>
                <p className="mt-1 text-xs text-ink-secondary">{v.text}</p>
                {provider.verificationStatus === "REJECTED" && provider.verificationNote && (
                  <p className="mt-2 rounded-2xl bg-red-50 p-3 text-xs text-red-800">Reason: {provider.verificationNote}</p>
                )}
              </div>
            </div>
          </Card>
        </aside>
      </div>
    </>
  );
}
