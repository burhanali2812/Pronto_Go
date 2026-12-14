import { useEffect, useState } from "react";
import { HardHat, Send, Undo2, X } from "lucide-react";
import { cancelReservation, listRequestWorkers, reserveWorker, skipRequest, submitOffer, withdrawOffer } from "../../../services/provider.service.js";
import { getErrorMessage, getFieldErrors } from "../../../services/api.js";
import { useCountdown } from "../../../hooks/useCountdown.js";
import Card from "../../../components/ui/Card.jsx";
import Button from "../../../components/ui/Button.jsx";
import Alert from "../../../components/ui/Alert.jsx";
import Spinner from "../../../components/ui/Spinner.jsx";
import TextField from "../../../components/ui/TextField.jsx";
import ChoiceChips from "../../../components/ChoiceChips.jsx";

const formatPrice = (n) => `Rs ${Number(n).toLocaleString("en-PK")}`;

function Countdown({ endsAt, label }) {
  const c = useCountdown(endsAt);
  if (!c) return null;
  return (
    <span className="rounded-full bg-peach px-2.5 py-0.5 text-sm font-medium text-peach-ink tabular-nums" aria-label={`${label}: ${c.label}`}>
      {c.label}
    </span>
  );
}

function arrivalText(offer, preferredAt) {
  if (offer.atPreferredTime) return `At the customer's time (${new Date(preferredAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })})`;
  return `Arrives in ${offer.arrivalMinutes} minutes`;
}

// Offer sent: waiting for the customer's 59-second decision.
function PendingOffer({ request, onChange }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const o = request.offer;

  async function handleWithdraw() {
    if (!window.confirm("Withdraw this offer? Your worker will be free again.")) return;
    setBusy(true);
    setError("");
    try {
      onChange(await withdrawOffer(request.requestId));
    } catch (e) {
      setError(getErrorMessage(e));
      onChange();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">Offer sent — waiting for the customer</h2>
        <Countdown endsAt={o.expiresAt} label="Time left for the customer" />
      </div>
      <dl className="mt-3 grid grid-cols-1 gap-2 text-sm sm:grid-cols-3">
        <div className="rounded-2xl bg-page p-3">
          <dt className="text-xs text-ink-secondary">{o.priceType === "ESTIMATE" ? "Estimate" : "Fixed price"}</dt>
          <dd className="text-lg font-bold">{formatPrice(o.priceAmount)}</dd>
          {o.priceType === "ESTIMATE" && <dd className="text-xs text-ink-secondary">Inspection fee {formatPrice(o.inspectionFee ?? 0)}</dd>}
        </div>
        <div className="rounded-2xl bg-page p-3">
          <dt className="text-xs text-ink-secondary">Arrival</dt>
          <dd className="font-medium">{arrivalText(o, request.preferredAt)}</dd>
        </div>
        <div className="rounded-2xl bg-page p-3">
          <dt className="text-xs text-ink-secondary">Worker</dt>
          <dd className="font-medium">{o.worker.fullName}</dd>
        </div>
      </dl>
      {o.note && <p className="mt-3 text-sm text-ink-secondary">Note: {o.note}</p>}
      <Alert type="error" className="mt-3">{error}</Alert>
      <Button variant="secondary" onClick={handleWithdraw} loading={busy} className="mt-4 w-full sm:w-auto">
        <Undo2 aria-hidden="true" className="h-4 w-4" /> Withdraw offer
      </Button>
    </Card>
  );
}

// Worker is held: enter price and arrival, then send.
function OfferForm({ request, onChange }) {
  const opts = request.offerOptions;
  const scheduled = request.preferredTime === "SCHEDULED";
  const [price, setPrice] = useState("");
  const [priceType, setPriceType] = useState("FIXED");
  const [fee, setFee] = useState("");
  const [arrival, setArrival] = useState(scheduled ? "preferred" : opts.arrivalOptions[1]);
  const [customArrival, setCustomArrival] = useState("");
  const [note, setNote] = useState("");
  const [errors, setErrors] = useState({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const arrivalChoices = [
    ...(scheduled ? [{ value: "preferred", label: "At customer's time" }] : []),
    ...opts.arrivalOptions.map((m) => ({ value: m, label: m < 60 ? `${m} min` : `${m / 60 === Math.floor(m / 60) ? m / 60 : (m / 60).toFixed(1)} hr` })),
    { value: "other", label: "Other" },
  ];

  function validate() {
    const next = {};
    const p = Number(price);
    if (!price || !Number.isInteger(p) || p < opts.priceMin || p > opts.priceMax) {
      next.priceAmount = `Enter a price from Rs ${opts.priceMin} to Rs ${opts.priceMax.toLocaleString("en-PK")}`;
    }
    if (priceType === "ESTIMATE") {
      const f = Number(fee);
      if (fee === "" || !Number.isInteger(f) || f < 0 || f > opts.inspectionFeeMax) next.inspectionFee = `Enter a fee from Rs 0 to Rs ${opts.inspectionFeeMax.toLocaleString("en-PK")}`;
    }
    if (arrival === "other") {
      const m = Number(customArrival);
      if (!Number.isInteger(m) || m < opts.arrivalMin || m > opts.arrivalMax) next.arrivalMinutes = `Enter ${opts.arrivalMin}–${opts.arrivalMax} minutes`;
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  async function handleSend(e) {
    e.preventDefault();
    if (!validate()) return;
    setBusy(true);
    setError("");
    const body = { priceAmount: Number(price), priceType, ...(priceType === "ESTIMATE" ? { inspectionFee: Number(fee) } : {}), ...(note.trim() ? { note: note.trim() } : {}) };
    if (arrival === "preferred") body.atPreferredTime = true;
    else body.arrivalMinutes = arrival === "other" ? Number(customArrival) : arrival;
    try {
      onChange(await submitOffer(request.requestId, body));
    } catch (err) {
      setErrors(getFieldErrors(err));
      setError(getErrorMessage(err));
      if (err?.response?.status === 409) onChange();
    } finally {
      setBusy(false);
    }
  }

  async function handleChangeWorker() {
    setBusy(true);
    try {
      await cancelReservation(request.requestId);
    } catch {
      /* the hold may already have ended; reload either way */
    }
    setBusy(false);
    onChange();
  }

  return (
    <Card>
      <form onSubmit={handleSend} noValidate className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">Your offer</h2>
          <span className="flex items-center gap-2 text-sm text-ink-secondary">
            Worker held for <Countdown endsAt={request.reservation.expiresAt} label="Worker hold time left" />
          </span>
        </div>
        <p className="flex flex-wrap items-center gap-2 text-sm">
          <HardHat aria-hidden="true" className="h-4 w-4 text-brand-600" />
          <span className="font-medium">{request.reservation.worker.fullName}</span>
          <button type="button" onClick={handleChangeWorker} disabled={busy} className="min-h-11 px-2 font-medium text-brand-600 underline-offset-2 hover:underline">
            Change worker
          </button>
        </p>
        <ChoiceChips
          label="Price type" required
          options={[
            { value: "FIXED", label: "Fixed price" },
            { value: "ESTIMATE", label: "Estimate (set after inspection)" },
          ]}
          value={priceType}
          onChange={setPriceType}
          hint={
            priceType === "FIXED"
              ? "The customer pays exactly this price. It cannot change after inspection."
              : "Your worker can send a new price after inspection. The customer must approve it before work starts."
          }
        />
        <TextField
          label={priceType === "FIXED" ? "Price (Rs)" : "Estimated price (Rs)"}
          required
          inputMode="numeric"
          placeholder="e.g. 1500"
          value={price}
          onChange={(e) => setPrice(e.target.value.replace(/\D/g, "").slice(0, 7))}
          error={errors.priceAmount}
        />
        {priceType === "ESTIMATE" && (
          <TextField
            label="Inspection fee (Rs)" required
            inputMode="numeric"
            placeholder="e.g. 300 (0 for free)"
            value={fee}
            onChange={(e) => setFee(e.target.value.replace(/\D/g, "").slice(0, 6))}
            hint="Paid only if the customer declines the new price and no work is done."
            error={errors.inspectionFee}
          />
        )}
        <ChoiceChips label="When will your worker arrive?" required options={arrivalChoices} value={arrival} onChange={setArrival} error={arrival !== "other" ? errors.arrivalMinutes : undefined} />
        {arrival === "other" && (
          <TextField
            label="Arrival time in minutes" required
            inputMode="numeric"
            placeholder={`${opts.arrivalMin}–${opts.arrivalMax}`}
            value={customArrival}
            onChange={(e) => setCustomArrival(e.target.value.replace(/\D/g, "").slice(0, 3))}
            error={errors.arrivalMinutes}
          />
        )}
        <TextField as="textarea" rows={2} dir="auto" label="Note for the customer (optional)" maxLength={opts.noteMax} value={note} onChange={(e) => setNote(e.target.value)} error={errors.note} />
        <Alert type="error">{error}</Alert>
        <Button type="submit" loading={busy} className="w-full sm:w-auto">
          <Send aria-hidden="true" className="h-4 w-4" /> Send offer
        </Button>
        <p className="text-xs text-ink-muted">The customer has {opts.decisionSeconds} seconds to accept your offer.</p>
      </form>
    </Card>
  );
}

// Choose a worker to hold, or skip the request.
function ChooseWorker({ request, onChange, onSkipped }) {
  const [workers, setWorkers] = useState(null);
  const [selected, setSelected] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    listRequestWorkers(request.requestId)
      .then((list) => active && (setWorkers(list), setSelected(list[0]?.id ?? null)))
      .catch((e) => active && (setWorkers([]), setError(getErrorMessage(e))));
    return () => {
      active = false;
    };
  }, [request.requestId]);

  async function handleReserve() {
    setBusy(true);
    setError("");
    try {
      await reserveWorker(request.requestId, selected);
      onChange();
    } catch (e) {
      setError(getErrorMessage(e));
      listRequestWorkers(request.requestId).then(setWorkers).catch(() => {});
    } finally {
      setBusy(false);
    }
  }

  async function handleSkip() {
    if (!window.confirm("Skip this request? It will be removed from your list.")) return;
    setBusy(true);
    try {
      await skipRequest(request.requestId);
      onSkipped();
    } catch (e) {
      setError(getErrorMessage(e));
      setBusy(false);
    }
  }

  return (
    <Card>
      <h2 className="font-semibold">Respond to this request</h2>
      <p className="mt-1 text-sm text-ink-secondary">
        Choose the worker you will send. They are held for {request.offerOptions.preparationMinutes} minutes while you enter the price.
      </p>
      {request.offer && ["EXPIRED", "WITHDRAWN"].includes(request.offer.status) && (
        <Alert type="info" className="mt-3">
          Your last offer {request.offer.status === "EXPIRED" ? "expired" : "was withdrawn"}. You can send a new one.
        </Alert>
      )}
      {workers === null ? (
        <div className="py-6 text-center text-brand-600">
          <Spinner label="Loading workers…" />
        </div>
      ) : workers.length === 0 ? (
        <Alert type="info" className="mt-3">No available worker has this skill right now.</Alert>
      ) : (
        <div role="radiogroup" aria-label="Choose a worker" className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {workers.map((w) => (
            <button
              key={w.id}
              type="button"
              role="radio"
              aria-checked={selected === w.id}
              onClick={() => setSelected(w.id)}
              className={`flex min-h-12 items-center gap-3 rounded-2xl border p-3 transition-all text-left ${selected === w.id ? "border-brand-500 bg-brand-50 ring-2 ring-brand-200" : "border-line bg-surface hover:border-brand-200"}`}
            >
              <HardHat aria-hidden="true" className="h-5 w-5 shrink-0 text-brand-600" />
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold">{w.fullName}</span>
                {w.experienceYears != null && <span className="block text-xs text-ink-muted">{w.experienceYears} years experience</span>}
              </span>
            </button>
          ))}
        </div>
      )}
      <Alert type="error" className="mt-3">{error}</Alert>
      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        <Button onClick={handleReserve} loading={busy} disabled={!selected} className="w-full sm:w-auto">
          Continue with this worker
        </Button>
        <Button variant="ghost" onClick={handleSkip} disabled={busy} className="w-full sm:w-auto">
          <X aria-hidden="true" className="h-4 w-4" /> Skip
        </Button>
      </div>
    </Card>
  );
}

export default function RespondPanel({ request, onChange, onSkipped }) {
  if (request.offer?.status === "PENDING") return <PendingOffer request={request} onChange={onChange} />;
  if (request.reservation?.status === "PREPARING") return <OfferForm key={request.reservation.id} request={request} onChange={onChange} />;
  if (request.canRespond) return <ChooseWorker request={request} onChange={onChange} onSkipped={onSkipped} />;
  return null;
}
