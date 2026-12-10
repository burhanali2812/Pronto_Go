import { useState } from "react";
import { Eye, HandCoins, Radar, Send } from "lucide-react";
import Card from "./ui/Card.jsx";
import Button from "./ui/Button.jsx";
import Alert from "./ui/Alert.jsx";
import ChoiceChips from "./ChoiceChips.jsx";
import { useCountdown } from "../hooks/useCountdown.js";

function Stat({ icon: Icon, value, label }) {
  return (
    <div className="flex items-center gap-3 rounded-lg bg-slate-50 p-3">
      <Icon aria-hidden="true" className="h-5 w-5 shrink-0 text-brand-600" />
      <div>
        <p className="text-lg leading-tight font-bold">{value}</p>
        <p className="text-xs text-ink-secondary">{label}</p>
      </div>
    </div>
  );
}

// Live search status for the customer (CLAUDE.md §10.4–10.5). Counts come from the server only.
export default function RequestActivity({ request, onExpand }) {
  const { status, activity, radiusKm } = request;
  const countdown = useCountdown(status === "SEARCHING" ? request.searchEndsAt : null);
  const [radius, setRadius] = useState(activity.expandOptionsKm[0]);
  const [expanding, setExpanding] = useState(false);
  const [error, setError] = useState("");

  if (!["SEARCHING", "NO_RESPONSE"].includes(status)) return null;
  const nobodyNearby = status === "SEARCHING" && activity.currentRoundNotified === 0;
  const selected = activity.expandOptionsKm.includes(radius) ? radius : activity.expandOptionsKm[0];

  async function handleExpand() {
    setExpanding(true);
    setError("");
    try {
      await onExpand(selected);
    } catch (e) {
      setError(e.message);
    } finally {
      setExpanding(false);
    }
  }

  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold">{status === "SEARCHING" ? "Finding providers" : "No provider has responded yet"}</h2>
        {countdown && !nobodyNearby && (
          <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-sm font-medium text-amber-700 tabular-nums" aria-label={`${countdown.label} left`}>
            {countdown.label} left
          </span>
        )}
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 lg:grid-cols-4">
        <Stat icon={Send} value={activity.providersNotified} label="Providers notified" />
        <Stat icon={Eye} value={activity.providersViewed} label="Viewed your request" />
        <Stat icon={HandCoins} value={activity.offersReceived} label="Offers received" />
        <Stat icon={Radar} value={`${radiusKm} km`} label="Search area" />
      </div>

      {nobodyNearby && (
        <p className="mt-3 text-sm text-ink-secondary">No available provider was found within {radiusKm} km right now.</p>
      )}
      {status === "SEARCHING" && !nobodyNearby && (
        <p className="mt-3 text-sm text-ink-secondary">
          {activity.offersPending > 0
            ? `${activity.offersPending} offer${activity.offersPending > 1 ? "s are" : " is"} waiting. Choosing an offer is coming in the next update.`
            : "Providers can respond until the timer ends."}
        </p>
      )}

      {activity.canExpand && (
        <div className="mt-4 space-y-3 border-t border-line pt-4">
          <ChoiceChips
            label="Search a wider area"
            options={activity.expandOptionsKm.map((km) => ({ value: km, label: `${km} km` }))}
            value={selected}
            onChange={setRadius}
          />
          <Alert type="error">{error}</Alert>
          <Button onClick={handleExpand} loading={expanding} className="w-full sm:w-auto">
            Search {selected} km
          </Button>
        </div>
      )}
      {status === "NO_RESPONSE" && !activity.canExpand && (
        <p className="mt-3 text-sm text-ink-secondary">This is the largest search area. You can cancel this request and try again later.</p>
      )}
    </Card>
  );
}
