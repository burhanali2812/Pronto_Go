import { useEffect, useState } from "react";
import { Link } from "react-router";
import { ArrowRight, ArrowUpRight, BadgeCheck, Briefcase, CalendarDays, CircleCheck, Clock, FileWarning, Inbox, MapPin, ShieldAlert, ShieldCheck, Store, Users, Wrench } from "lucide-react";
import { useAuth } from "../../context/AuthContext.jsx";
import Card from "../../components/ui/Card.jsx";
import CategoryIcon from "../../components/CategoryIcon.jsx";
import Alert from "../../components/ui/Alert.jsx";
import { listWorkers, setProviderOnline } from "../../services/worker.service.js";
import { listIncomingRequests } from "../../services/provider.service.js";
import { listProviderJobs } from "../../services/job.service.js";
import { getErrorMessage } from "../../services/api.js";
import { HERO_PHOTOS } from "../../utils/servicePhotos.js";
import { peek } from "../../utils/cache.js";

const VERIFICATION = {
  NOT_SUBMITTED: { icon: FileWarning, tone: "bg-amber-50 text-amber-700", title: "Not verified yet", text: "Finish setup to start receiving customer requests." },
  PENDING: { icon: Clock, tone: "bg-brand-50 text-brand-700", title: "Under review", text: "An admin is reviewing your documents." },
  APPROVED: { icon: BadgeCheck, tone: "bg-emerald-50 text-teal", title: "Verified business", text: "You can receive eligible customer requests." },
  REJECTED: { icon: ShieldAlert, tone: "bg-red-50 text-red-700", title: "Verification rejected", text: "Check the reason below, fix your details and resubmit." },
};

function SetupCard({ setup }) {
  const steps = [
    { label: "Business details", done: setup.businessComplete },
    { label: "Verification documents", done: setup.documentsComplete && setup.submitted },
  ];
  const doneCount = steps.filter((s) => s.done).length;
  return (
    <Card className="border-brand-100 bg-brand-50/50">
      <h2 className="font-semibold">Complete your profile</h2>
      <p className="mt-1 text-sm text-ink-secondary">{doneCount} of 2 steps done</p>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-white" aria-hidden="true">
        <div className="h-full rounded-full bg-brand-600 transition-all" style={{ width: `${(doneCount / 2) * 100}%` }} />
      </div>
      <ul className="mt-3 space-y-1 text-sm">
        {steps.map((s) => (
          <li key={s.label} className={s.done ? "text-teal" : "text-ink-secondary"}>
            {s.done ? "✓" : "○"} {s.label}
          </li>
        ))}
      </ul>
      <Link to="/provider/setup" className="mt-4 inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-brand-600 px-5 text-sm font-semibold text-white hover:bg-brand-700 sm:w-auto">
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
          <h2 className="font-semibold">{provider.isOnline ? "You are online" : "You are offline"}</h2>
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
          className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${provider.isOnline ? "bg-teal" : "bg-slate-300"}`}
        >
          <span className={`inline-block h-6 w-6 rounded-full bg-white shadow transition-transform ${provider.isOnline ? "translate-x-7" : "translate-x-1"}`} />
        </button>
      </div>
      <Alert type="error" className="mt-3">{error}</Alert>
      <Alert type="info" className="mt-3">{notice}</Alert>
    </Card>
  );
}

const QUICK = [
  { to: "/provider/requests", icon: Inbox, tone: "bg-brand-50 text-brand-600", title: "Review requests", text: "See what customers need" },
  { to: "/provider/workers", icon: Users, tone: "bg-teal-50 text-teal", title: "Manage workers", text: "Check team availability" },
  { to: "/provider/jobs", icon: Briefcase, tone: "bg-violet-50 text-violet-600", title: "Track jobs", text: "Follow every assignment" },
  { to: "/provider/shop", icon: Store, tone: "bg-amber-50 text-amber-600", title: "Manage shop", text: "Update your catalog" },
];

function Stat({ label, value, detail, icon: Icon, tone }) {
  return (
    <div className="lift relative overflow-hidden rounded-[9px] border border-line bg-white px-4 py-4 shadow-card">
      <span aria-hidden="true" className={`absolute -top-8 -right-8 h-24 w-24 rounded-full opacity-50 ${tone}`} />
      <span aria-hidden="true" className={`absolute top-4 right-4 h-10 w-10 rounded-full border-2 border-dashed opacity-30 ${tone}`} />
      <span className={`relative grid h-[33px] w-[33px] place-items-center rounded-lg ${tone}`}>
        <Icon aria-hidden="true" className="h-[18px] w-[18px]" />
      </span>
      <span className="mt-3.5 block text-[27px] leading-tight font-semibold tracking-tight">{value ?? "—"}</span>
      <span className="mt-2 block text-xs font-semibold">{label}</span>
      <span className="mt-1 block text-[11px] text-ink-muted">{detail}</span>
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
    settle("requests", listIncomingRequests().then((d) => d.requests.length));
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
    };
  }, []);
  return counts;
}

export default function ProviderHomePage() {
  const { user, provider, setSession } = useAuth();
  const counts = useCounts();
  const v = VERIFICATION[provider.verificationStatus] ?? VERIFICATION.NOT_SUBMITTED;
  const Icon = v.icon;
  const needsSetup = provider.verificationStatus === "NOT_SUBMITTED" || provider.verificationStatus === "REJECTED";
  const today = new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric", year: "numeric" });

  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[10px] font-semibold tracking-[0.17em] text-ink-muted uppercase">Your workspace at a glance</p>
          <h1 className="mt-1.5 text-[28px] font-bold">Dashboard</h1>
          <p className="mt-1 text-sm text-ink-muted">Your requests, team and jobs — all in one place.</p>
        </div>
        <span className="hidden items-center gap-2 rounded-md border border-line bg-white px-3 py-2 text-xs text-ink-secondary sm:flex">
          <CalendarDays aria-hidden="true" className="h-4 w-4" /> {today}
        </span>
      </div>

      <section className="relative mb-6 flex min-h-[237px] overflow-hidden rounded-xl border border-brand-100 bg-brand-50 p-6 sm:p-8">
        <div className="relative z-10 flex-1">
          <span className="flex items-center gap-2 text-[10px] font-semibold tracking-[0.16em] text-brand-600 uppercase">
            <span className="h-[5px] w-[5px] rounded-full bg-brand-600" /> Your day, simplified
          </span>
          <h2 className="mt-3.5 text-[26px] font-bold tracking-tight sm:text-[28px]">
            Welcome back, {user.fullName.split(" ")[0]}
            <span className="text-brand-600">.</span>
          </h2>
          <p className="mt-2 max-w-lg text-sm leading-relaxed text-ink-secondary">
            {provider.businessName ? `${provider.businessName} · ` : ""}
            {counts.requests != null
              ? `You have ${counts.requests} request${counts.requests === 1 ? "" : "s"} to review.`
              : "Finish setup and go online to receive customer requests."}{" "}
            Pick a request, choose a worker, then send your offer.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link to="/provider/requests" className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-brand-600 px-4 text-sm font-semibold text-white hover:bg-brand-700">
              <Inbox aria-hidden="true" className="h-[18px] w-[18px]" /> Review requests <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </Link>
            <Link to="/provider/workers" className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-line bg-white px-4 text-sm font-semibold hover:bg-page">
              <Users aria-hidden="true" className="h-[18px] w-[18px]" /> My workers
            </Link>
          </div>
        </div>
        <div aria-hidden="true" className="relative -m-8 hidden w-[310px] shrink-0 md:block">
          <div className="absolute top-[-20px] left-[19px] h-[280px] w-[280px] rounded-full border border-brand-600/10" />
          <div className="absolute top-[15px] left-[54px] h-[210px] w-[210px] rounded-full border border-brand-600/10" />
          <div className="absolute top-[40px] left-[84px] h-[150px] w-[150px] overflow-hidden rounded-full border-[5px] border-white bg-white shadow-lift">
            <img src={HERO_PHOTOS.worker} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" />
          </div>
          <div className="absolute top-[22px] left-[196px] grid h-11 w-11 -rotate-[10deg] place-items-center rounded-xl bg-white text-brand-600 shadow-card motion-safe:animate-float">
            <Wrench className="h-5 w-5" />
          </div>
          <div className="absolute top-[96px] right-[18px] grid h-12 w-12 rotate-12 motion-safe:animate-float-slow place-items-center rounded-xl bg-white text-emerald-600 shadow-card">
            <CircleCheck className="h-6 w-6" />
          </div>
          <div className="absolute top-[125px] left-[40px] grid h-12 w-12 -rotate-[9deg] motion-safe:animate-float place-items-center rounded-xl bg-white text-teal shadow-card">
            <Users className="h-6 w-6" />
          </div>
          <div className="absolute top-[195px] left-[56px] flex items-center gap-2.5 rounded-lg border border-line bg-white px-3.5 py-2.5 shadow-card">
            <ShieldCheck className="h-5 w-5 text-emerald-600" />
            <div>
              <strong className="block text-[11px]">Great service. Every time.</strong>
              <small className="text-[10px] text-ink-muted">Your skills, their peace of mind.</small>
            </div>
          </div>
        </div>
      </section>

      <section aria-label="Quick actions">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="text-base font-bold">What would you like to do?</h2>
          <span className="hidden text-xs text-ink-muted sm:inline">Your everyday shortcuts</span>
        </div>
        <div className="stagger grid grid-cols-2 gap-3 xl:grid-cols-4">
          {QUICK.map(({ to, icon: QIcon, tone, title, text }) => (
            <Link key={to} to={to} className="flex min-h-[88px] flex-col items-start gap-3 rounded-xl border border-line bg-white px-4 py-4 shadow-card lift hover:border-brand-600 hover:bg-brand-50 sm:flex-row sm:items-center">
              <span className={`grid h-[42px] w-[42px] shrink-0 place-items-center rounded-[11px] ${tone}`}>
                <QIcon aria-hidden="true" className="h-[22px] w-[22px]" />
              </span>
              <span className="min-w-0">
                <strong className="block text-[13px] font-semibold">{title}</strong>
                <small className="mt-1 block text-[11px] text-ink-muted">{text}</small>
              </span>
              <ArrowUpRight aria-hidden="true" className="ml-auto hidden h-[18px] w-[18px] shrink-0 text-ink-muted sm:block" />
            </Link>
          ))}
        </div>
      </section>

      <div className="stagger my-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Incoming requests" value={counts.requests} detail="Waiting for your review" icon={Inbox} tone="bg-brand-50 text-brand-600" />
        <Stat label="Active jobs" value={counts.jobs} detail="Currently in progress" icon={Briefcase} tone="bg-teal-50 text-teal" />
        <Stat label="Available workers" value={counts.available} detail="Ready to take a job" icon={CircleCheck} tone="bg-emerald-50 text-emerald-600" />
        <Stat label="Team size" value={counts.workers} detail="Active workers" icon={Users} tone="bg-violet-50 text-violet-600" />
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0 space-y-5">
          <OnlineCard provider={provider} onChange={(updated) => setSession((s) => ({ ...s, provider: updated }))} />

          {provider.setup.businessComplete && (
            <Card>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="font-semibold">Services and area</h2>
                  <p className="mt-1 flex items-center gap-1 text-sm text-ink-secondary">
                    <MapPin aria-hidden="true" className="h-4 w-4 shrink-0" />
                    <span className="truncate">{[provider.addressLine, provider.city].filter(Boolean).join(", ")}</span>
                  </p>
                  <p className="mt-0.5 text-sm text-ink-secondary">Travels up to {provider.coverageRadiusKm} km</p>
                </div>
                <Link to="/provider/setup?step=business" className="inline-flex min-h-11 items-center rounded-lg border border-line px-4 text-sm font-semibold hover:bg-page">
                  Edit
                </Link>
              </div>
              <ul className="mt-3 flex flex-wrap gap-2">
                {provider.categories.map((c) => (
                  <li key={c.id} className="inline-flex items-center gap-1.5 rounded-md bg-page px-2.5 py-1 text-xs font-medium ring-1 ring-line">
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
              <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-lg ${v.tone}`}>
                <Icon aria-hidden="true" className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <h2 className="text-sm font-semibold">{v.title}</h2>
                <p className="mt-1 text-xs text-ink-secondary">{v.text}</p>
                {provider.verificationStatus === "REJECTED" && provider.verificationNote && (
                  <p className="mt-2 rounded-md bg-red-50 p-2.5 text-xs text-red-800">Reason: {provider.verificationNote}</p>
                )}
              </div>
            </div>
          </Card>
        </aside>
      </div>
    </>
  );
}
