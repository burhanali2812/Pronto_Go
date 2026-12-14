import { useState } from "react";
import { BadgeCheck, Clock, HardHat, MapPin } from "lucide-react";
import Card from "./ui/Card.jsx";
import Button from "./ui/Button.jsx";
import Alert from "./ui/Alert.jsx";
import { useCountdown } from "../hooks/useCountdown.js";

export const formatPrice = (n) => `Rs ${Number(n).toLocaleString("en-PK")}`;

export function arrivalLabel(o, preferredAt) {
  if (o.atPreferredTime) return `At your chosen time${preferredAt ? ` (${new Date(preferredAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })})` : ""}`;
  return `Arrives in ${o.arrivalMinutes} min`;
}

function OfferCard({ offer, preferredAt, cheapest, onAccept, onReject, busyId }) {
  const countdown = useCountdown(offer.expiresAt);
  const expired = countdown && countdown.seconds === 0;
  const busy = busyId === offer.id;
  if (expired) return null; // the server expires it within seconds; hide it now

  return (
    <li className="rounded-3xl border border-line/70 bg-surface p-4 transition-shadow hover:shadow-card">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 font-semibold">
            <span className="truncate">{offer.provider.businessName}</span>
            {offer.provider.verified && <BadgeCheck aria-label="Verified business" className="h-4 w-4 shrink-0 text-teal" />}
          </p>
          {offer.distanceKm != null && (
            <p className="mt-0.5 flex items-center gap-1 text-xs text-ink-muted">
              <MapPin aria-hidden="true" className="h-3.5 w-3.5" /> {offer.distanceKm} km away
            </p>
          )}
        </div>
        {countdown && (
          <span
            className={`rounded-full px-2.5 py-0.5 text-sm font-semibold tabular-nums ${countdown.seconds <= 15 ? "bg-red-50 text-red-700" : "bg-peach text-peach-ink"}`}
            aria-label={`${countdown.seconds} seconds left to decide`}
          >
            0:{String(Math.min(countdown.seconds, 59)).padStart(2, "0")}
          </span>
        )}
      </div>

      <div className="mt-3 flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <p className="text-2xl font-bold">{formatPrice(offer.priceAmount)}</p>
        {cheapest && <span className="rounded-full bg-sky-50 px-2 py-0.5 text-xs font-medium text-teal">Lowest price</span>}
      </div>
      <p className="text-xs text-ink-muted">
        {offer.priceType === "ESTIMATE"
          ? `Estimate — final price after inspection, needs your approval. Inspection fee ${formatPrice(offer.inspectionFee ?? 0)} if you decline.`
          : "Fixed price — will not change"}
      </p>

      <ul className="mt-3 space-y-1.5 text-sm text-ink-secondary">
        <li className="flex items-center gap-2">
          <Clock aria-hidden="true" className="h-4 w-4 shrink-0" /> {arrivalLabel(offer, preferredAt)}
        </li>
        <li className="flex items-center gap-2">
          <HardHat aria-hidden="true" className="h-4 w-4 shrink-0" /> {offer.worker.fullName}
          {offer.worker.experienceYears != null && ` · ${offer.worker.experienceYears} yrs experience`}
        </li>
      </ul>
      {offer.note && (
        <p dir="auto" className="mt-2 rounded-2xl bg-page p-2.5 text-sm">
          {offer.note}
        </p>
      )}

      <div className="mt-4 grid grid-cols-2 gap-2">
        <Button variant="secondary" onClick={() => onReject(offer)} disabled={Boolean(busyId)}>
          Reject
        </Button>
        <Button onClick={() => onAccept(offer)} loading={busy} disabled={Boolean(busyId) && !busy}>
          Accept
        </Button>
      </div>
    </li>
  );
}

// Offers to compare, each with its own 59-second decision timer (backend decides validity).
export default function OfferCards({ request, onAccept, onReject }) {
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState("");
  if (!request.offers?.length) return null;
  const lowest = Math.min(...request.offers.map((o) => o.priceAmount));

  async function run(action, offer) {
    setBusyId(offer.id);
    setError("");
    try {
      await action(offer);
    } catch (e) {
      setError(e.message);
    } finally {
      setBusyId(null);
    }
  }

  return (
    <Card>
      <h2 className="font-semibold">Offers ({request.offers.length})</h2>
      <p className="mt-0.5 text-sm text-ink-secondary">Each offer is valid for 59 seconds. Accept the one you want.</p>
      <Alert type="error" className="mt-3">{error}</Alert>
      <ul className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
        {request.offers.map((o) => (
          <OfferCard
            key={o.id}
            offer={o}
            preferredAt={request.preferredAt}
            cheapest={request.offers.length > 1 && o.priceAmount === lowest}
            onAccept={(offer) => run(onAccept, offer)}
            onReject={(offer) => run(onReject, offer)}
            busyId={busyId}
          />
        ))}
      </ul>
    </Card>
  );
}
