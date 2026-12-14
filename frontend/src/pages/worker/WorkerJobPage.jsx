import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router";
import { ArrowLeft, Camera, Check, CheckCircle2, Hourglass, MapPin, Navigation, Phone, Trash2, Wallet, Wrench } from "lucide-react";
import { cancelWorkerJob, deleteJobPhoto, getMyJob, jobStep, uploadJobPhoto } from "../../services/job.service.js";
import CancelJobDialog, { CancellationNotice } from "../../components/job/CancelJobDialog.jsx";
import { useSocketEvent } from "../../hooks/useSocketEvent.js";
import { useShareLocation } from "../../hooks/useShareLocation.js";
import { useAuth } from "../../context/AuthContext.jsx";
import { apiFileUrl, getErrorMessage, getFieldErrors } from "../../services/api.js";
import { formatPrice } from "../../components/OfferCards.jsx";
import { FINDING_LABELS, JobStatusBadge } from "../../components/job/JobParts.jsx";
import Alert from "../../components/ui/Alert.jsx";
import Spinner from "../../components/ui/Spinner.jsx";
import TextField from "../../components/ui/TextField.jsx";
import { serviceTitle } from "../../utils/requestServices.js";

// Worker job screen: one clear step at a time, big buttons, very little typing.
function BigButton({ onClick, busy, disabled, tone = "brand", children }) {
  const colors = tone === "teal" ? "bg-navy-900 shadow-lift hover:bg-navy-800" : "bg-brand-600 shadow-brand hover:bg-brand-700 dark:hover:bg-brand-500";
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy || disabled}
      aria-busy={busy || undefined}
      className={`flex min-h-16 w-full items-center justify-center gap-3 rounded-full px-4 text-lg font-bold text-white transition-all hover:-translate-y-0.5 disabled:translate-y-0 disabled:opacity-50 ${colors}`}
    >
      {busy ? <Spinner className="h-5 w-5" /> : null}
      {children}
    </button>
  );
}

function StepCard({ icon: Icon, title, text, children }) {
  return (
    <section className="space-y-4 rounded-3xl bg-tone-lavender p-5">
      <div className="flex items-start gap-3">
        <Icon aria-hidden="true" className="h-9 w-9 shrink-0 text-brand-600" />
        <div>
          <h2 className="text-xl font-bold">{title}</h2>
          {text && <p className="mt-1 text-base text-ink-secondary">{text}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}

function Inspection({ job, run, busy }) {
  const [findings, setFindings] = useState([]);
  const [note, setNote] = useState("");
  const [mode, setMode] = useState(null); // null | "REVISE"
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const toggle = (f) => setFindings((list) => (list.includes(f) ? list.filter((x) => x !== f) : [...list, f]));
  const noFindings = findings.length === 0;

  return (
    <StepCard icon={Wrench} title="What did you find?" text="Tap all that are true.">
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {Object.entries(FINDING_LABELS).map(([key, label]) => {
          const on = findings.includes(key);
          return (
            <button
              key={key}
              type="button"
              aria-pressed={on}
              onClick={() => toggle(key)}
              className={`flex min-h-14 items-center gap-2 rounded-2xl border-2 px-4 text-left text-base font-semibold ${on ? "border-brand-600 bg-surface text-brand-700" : "border-line bg-surface text-ink"}`}
            >
              <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-lg border-2 ${on ? "border-brand-600 bg-brand-600 text-white" : "border-line"}`}>
                {on && <Check aria-hidden="true" className="h-4 w-4" />}
              </span>
              {label}
            </button>
          );
        })}
      </div>
      <TextField as="textarea" rows={2} dir="auto" label="Note (optional)" maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} />

      {mode !== "REVISE" ? (
        <div className="space-y-3">
          <BigButton tone="teal" busy={busy} disabled={noFindings} onClick={() => run("inspection", { findings, ...(note.trim() ? { note: note.trim() } : {}), action: "CONTINUE" })}>
            Start work at {formatPrice(job.agreedPrice)}
          </BigButton>
          {job.priceType === "ESTIMATE" && (
            <button type="button" disabled={noFindings} onClick={() => setMode("REVISE")} className="min-h-14 w-full rounded-full border-2 border-line bg-surface text-lg font-bold disabled:opacity-50">
              Price is different — enter new price
            </button>
          )}
          {noFindings && <p className="text-center text-sm text-ink-secondary">Tap what you found first.</p>}
        </div>
      ) : (
        <div className="space-y-3 rounded-3xl bg-surface p-4">
          <TextField
            label="New price (Rs)" required
            inputMode="numeric"
            placeholder="e.g. 2500"
            value={amount}
            onChange={(e) => setAmount(e.target.value.replace(/\D/g, "").slice(0, 7))}
            className="text-lg"
          />
          <TextField label="Why? (the customer will read this)" required dir="auto" maxLength={300} placeholder="e.g. Pipe is broken, needs replacing" value={reason} onChange={(e) => setReason(e.target.value)} />
          <p className="text-sm text-ink-secondary">
            Do not start work. The customer must approve first. If they decline, collect only the inspection fee ({formatPrice(job.inspectionFee ?? 0)}).
          </p>
          <BigButton
            busy={busy}
            disabled={!amount || reason.trim().length < 3}
            onClick={() => run("inspection", { findings, ...(note.trim() ? { note: note.trim() } : {}), action: "REVISE", amount: Number(amount), reason: reason.trim() })}
          >
            Send new price to customer
          </BigButton>
          <button type="button" onClick={() => setMode(null)} className="min-h-11 w-full text-base font-medium text-ink-secondary">
            Back
          </button>
        </div>
      )}
    </StepCard>
  );
}

function Photos({ job, setJob, run, busy }) {
  const input = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const full = job.photos.length >= job.maxPhotos;

  async function pick(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploading(true);
    setError("");
    try {
      setJob(await uploadJobPhoto(job.id, file));
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setUploading(false);
    }
  }

  async function remove(photoId) {
    setError("");
    try {
      setJob(await deleteJobPhoto(job.id, photoId));
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }

  return (
    <StepCard icon={Camera} title="Work done? Take a photo" text={`Take 1 to ${job.maxPhotos} photos of the finished work, then tap Work finished.`}>
      {job.photos.length > 0 && (
        <ul className="grid grid-cols-3 gap-2">
          {job.photos.map((p) => (
            <li key={p.id} className="relative aspect-square overflow-hidden rounded-2xl border border-line/70 bg-surface">
              <img src={apiFileUrl(p.url)} alt="Finished work" className="h-full w-full object-cover" />
              <button type="button" onClick={() => remove(p.id)} aria-label="Remove photo" className="absolute top-1 right-1 grid h-10 w-10 place-items-center rounded-full bg-surface/90 text-red-600 shadow">
                <Trash2 aria-hidden="true" className="h-5 w-5" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" capture="environment" className="hidden" onChange={pick} />
      {!full && (
        <button
          type="button"
          onClick={() => input.current?.click()}
          disabled={uploading}
          className="flex min-h-16 w-full items-center justify-center gap-3 rounded-3xl border-2 border-dashed border-brand-400 bg-surface text-lg font-bold text-brand-700 disabled:opacity-60"
        >
          {uploading ? <Spinner className="h-5 w-5" /> : <Camera aria-hidden="true" className="h-6 w-6" />}
          {uploading ? "Uploading…" : job.photos.length ? "Add another photo" : "Take photo"}
        </button>
      )}
      <Alert type="error">{error}</Alert>
      <BigButton tone="teal" busy={busy} disabled={job.photos.length === 0 || uploading} onClick={() => run("complete")}>
        <CheckCircle2 aria-hidden="true" className="h-6 w-6" /> Work finished
      </BigButton>
    </StepCard>
  );
}

function Payment({ job, run, busy }) {
  const feeOnly = job.status === "INSPECTION_ONLY";
  const amount = job.amountDue;
  function confirmPaid() {
    if (window.confirm(`Did you receive ${formatPrice(amount)} in cash?`)) run("payment", { amount });
  }
  return (
    <StepCard
      icon={Wallet}
      title={`Collect ${formatPrice(amount)} in cash`}
      text={feeOnly ? "The customer declined the new price. Do not do the work. Collect only the inspection fee." : "The work is finished. Collect the agreed price."}
    >
      <BigButton tone="teal" busy={busy} onClick={confirmPaid}>
        I received {formatPrice(amount)}
      </BigButton>
    </StepCard>
  );
}

// Simple, always-visible note so the worker knows the customer can (or cannot) see them.
const SHARING_NOTE = {
  starting: { tone: "bg-sky-50 text-teal", text: "Turning on your location…" },
  sharing: { tone: "bg-sky-50 text-teal", text: "The customer can see you on the map. Keep this screen open." },
  denied: { tone: "bg-peach text-peach-ink", text: "Location is blocked. Allow location for ProntoGo in your browser so the customer can see you coming." },
  unsupported: { tone: "bg-peach text-peach-ink", text: "This phone cannot share location. The customer will not see you on the map." },
  error: { tone: "bg-peach text-peach-ink", text: "Could not share your location right now. Trying again…" },
};

function LocationSharing({ job }) {
  const status = useShareLocation(job.id, job.status === "ON_THE_WAY");
  const note = SHARING_NOTE[status];
  if (!note) return null;
  return (
    <p role="status" className={`mt-4 flex items-start gap-2 rounded-2xl px-4 py-3 text-base font-medium ${note.tone}`}>
      <Navigation aria-hidden="true" className={`mt-0.5 h-5 w-5 shrink-0 ${status === "sharing" ? "motion-safe:animate-pulse" : ""}`} />
      {note.text}
    </p>
  );
}

function CurrentStep({ job, setJob, run, busy }) {
  switch (job.nextStep) {
    case "CONFIRM":
      return (
        <StepCard icon={Check} title="New job for you" text="Check the address and problem below, then confirm.">
          <BigButton busy={busy} onClick={() => run("confirm")}>Confirm job</BigButton>
        </StepCard>
      );
    case "START_TRAVEL":
      return (
        <StepCard icon={Navigation} title="Go to the customer" text="Tap when you leave.">
          <BigButton busy={busy} onClick={() => run("on-the-way")}>I am on the way</BigButton>
        </StepCard>
      );
    case "ARRIVED":
      return (
        <StepCard icon={MapPin} title="Reached the customer?" text="Tap when you arrive.">
          <BigButton busy={busy} onClick={() => run("arrived")}>I have arrived</BigButton>
          <LocationSharing job={job} />
        </StepCard>
      );
    case "REPORT_INSPECTION":
      return <Inspection job={job} run={run} busy={busy} />;
    case "WAIT_FOR_CUSTOMER":
      return (
        <StepCard
          icon={Hourglass}
          title="Waiting for the customer"
          text={`You sent a new price of ${formatPrice(job.pendingRevision?.amount ?? 0)}. Do not start work until the customer approves. This screen updates by itself.`}
        />
      );
    case "COMPLETE":
      return <Photos job={job} setJob={setJob} run={run} busy={busy} />;
    case "COLLECT_PAYMENT":
    case "COLLECT_INSPECTION_FEE":
      return <Payment job={job} run={run} busy={busy} />;
    default:
      if (job.status === "CANCELLED") {
        return (
          <section className="space-y-4 rounded-3xl bg-red-50 p-5">
            <CancellationNotice cancellation={job.cancellation} audience="worker" className="border-0 bg-transparent p-0 text-base" />
            <Link to="/worker" className="inline-flex min-h-14 w-full items-center justify-center rounded-full bg-navy-900 text-lg font-bold text-white shadow-lift">
              Back to home
            </Link>
          </section>
        );
      }
      return (
        <section className="rounded-3xl bg-tone-blue p-6 text-center">
          <CheckCircle2 aria-hidden="true" className="mx-auto h-12 w-12 text-teal" />
          <h2 className="mt-3 text-xl font-bold">Job done</h2>
          {job.amountPaid != null && <p className="mt-1 text-base">You collected {formatPrice(job.amountPaid)}.</p>}
          <Link to="/worker" className="mt-4 inline-flex min-h-14 w-full items-center justify-center rounded-full bg-navy-900 text-lg font-bold text-white shadow-lift">
            Back to home
          </Link>
        </section>
      );
  }
}

export default function WorkerJobPage() {
  const { id } = useParams();
  const { refresh } = useAuth();
  const [job, setJob] = useState(null);
  const [loadError, setLoadError] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);

  const load = useCallback(async () => {
    try {
      setJob(await getMyJob(id));
      setLoadError("");
    } catch (e) {
      setLoadError(getErrorMessage(e));
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);
  // The customer approved or declined a price, or the job changed elsewhere.
  useSocketEvent("job:status_updated", (p) => p?.jobId === id && load(), { onReconnect: load });

  async function run(action, body) {
    setBusy(true);
    setError("");
    try {
      setJob(await jobStep(id, action, body));
      if (action === "on-the-way" || action === "payment") refresh(); // worker status changed
    } catch (e) {
      const fields = Object.values(getFieldErrors(e));
      setError(fields[0] ?? getErrorMessage(e));
      if (e?.response?.status === 409) load();
    } finally {
      setBusy(false);
    }
  }

  if (loadError) return <Alert type="error">{loadError}</Alert>;
  if (!job) {
    return (
      <div className="py-12 text-center text-brand-600">
        <Spinner label="Loading job…" />
      </div>
    );
  }

  const phone = job.customer.phone;
  const { latitude, longitude } = job.location;
  return (
    <div className="mx-auto max-w-lg space-y-5">
      <Link to="/worker" className="inline-flex min-h-11 items-center gap-1 rounded-full bg-surface px-4 text-base font-semibold text-ink-secondary shadow-card ring-1 ring-line/70">
        <ArrowLeft aria-hidden="true" className="h-5 w-5" /> Home
      </Link>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-[26px] font-extrabold tracking-tight">{serviceTitle(job)}</h1>
        <JobStatusBadge status={job.status} paid={Boolean(job.paidAt)} />
      </div>

      <Alert type="error">{error}</Alert>
      <CurrentStep job={job} setJob={setJob} run={run} busy={busy} />
      {job.canCancel && (
        <button
          type="button"
          onClick={() => setCancelOpen(true)}
          className="flex min-h-12 w-full items-center justify-center rounded-full text-base font-semibold text-red-700 underline-offset-4 hover:underline"
        >
          I can't do this job
        </button>
      )}
      <CancelJobDialog
        open={cancelOpen}
        large
        onClose={() => setCancelOpen(false)}
        feeText="Cancelling adds a penalty to your business. Tell your manager first if you can."
        onCancel={async (body) => {
          setJob(await cancelWorkerJob(id, body));
          refresh(); // you are free again
        }}
      />

      <section className="space-y-3 rounded-3xl border border-line/70 bg-surface p-5 text-base shadow-card">
        <div>
          <p className="text-xs font-semibold tracking-wide text-ink-muted uppercase">Customer</p>
          <p className="text-lg font-semibold">{job.customer.fullName}</p>
        </div>
        {phone ? (
          <a href={`tel:${phone}`} className="flex min-h-14 items-center justify-center gap-2 rounded-full border-2 border-line text-lg font-bold text-brand-700 transition-colors hover:border-brand-200 hover:bg-brand-50">
            <Phone aria-hidden="true" className="h-5 w-5" /> Call customer
          </a>
        ) : (
          job.customer.email && <p className="text-ink-secondary">{job.customer.email}</p>
        )}
        <p className="flex gap-2">
          <MapPin aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-ink-muted" />
          {[job.location.addressLine, job.location.city].filter(Boolean).join(", ")}
        </p>
        <a
          href={`https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=17/${latitude}/${longitude}`}
          target="_blank"
          rel="noreferrer"
          className="flex min-h-14 items-center justify-center gap-2 rounded-full border-2 border-line text-lg font-bold text-brand-700 transition-colors hover:border-brand-200 hover:bg-brand-50"
        >
          <Navigation aria-hidden="true" className="h-5 w-5" /> Open map
        </a>
      </section>

      <section className="space-y-3 rounded-3xl border border-line/70 bg-surface p-5 shadow-card">
        <h2 className="text-xs font-semibold tracking-wide text-ink-muted uppercase">Problem</h2>
        <p dir="auto" className="text-left text-base whitespace-pre-line">{job.description}</p>
        {job.images.length > 0 && (
          <ul className="grid grid-cols-3 gap-2">
            {job.images.map((img) => (
              <li key={img.id}>
                <a href={apiFileUrl(img.url)} target="_blank" rel="noreferrer" className="block aspect-square overflow-hidden rounded-2xl border border-line/70 bg-page">
                  <img src={apiFileUrl(img.url)} alt="Problem photo" loading="lazy" className="h-full w-full object-cover" />
                </a>
              </li>
            ))}
          </ul>
        )}
        <p className="border-t border-line pt-3 text-base">
          <span className="font-semibold">{formatPrice(job.agreedPrice)}</span>{" "}
          <span className="text-ink-secondary">{job.priceType === "ESTIMATE" ? "estimate (can change after inspection)" : "fixed price"}</span>
        </p>
      </section>
    </div>
  );
}
