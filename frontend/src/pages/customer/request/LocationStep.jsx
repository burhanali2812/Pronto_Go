import { useRef, useState } from "react";
import { Crosshair, MapPin } from "lucide-react";
import LocationPicker from "../../../components/map/LocationPicker.jsx";
import ChoiceChips from "../../../components/ChoiceChips.jsx";
import TextField from "../../../components/ui/TextField.jsx";
import RequiredMark from "../../../components/ui/RequiredMark.jsx";
import Button from "../../../components/ui/Button.jsx";
import { reverseGeocode } from "../../../services/geocoding.service.js";

function toLocalInput(date) {
  const d = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return d.toISOString().slice(0, 16);
}

export default function LocationStep({ draft, setDraft, addresses, options, errors }) {
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState("");
  const lookup = useRef(null);
  const set = (patch) => setDraft((d) => ({ ...d, ...patch }));
  const loc = draft.location;

  async function placePin(pos) {
    set({ location: { ...loc, latitude: pos.lat, longitude: pos.lng }, addressId: null });
    lookup.current?.abort();
    const controller = new AbortController();
    lookup.current = controller;
    try {
      const found = await reverseGeocode(pos.lat, pos.lng, controller.signal);
      setDraft((d) => ({ ...d, location: { ...d.location, addressLine: found.addressLine || d.location.addressLine, city: found.city || d.location.city } }));
    } catch {
      // Manual entry still works.
    }
  }

  function useCurrentLocation() {
    setGeoError("");
    if (!navigator.geolocation) return setGeoError("Your browser cannot share location. Tap the map instead.");
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setLocating(false);
        placePin({ lat: p.coords.latitude, lng: p.coords.longitude });
      },
      () => {
        setLocating(false);
        setGeoError("Location permission was denied. Tap the map to set the location.");
      },
      { enableHighAccuracy: true, timeout: 15000 },
    );
  }

  function chooseAddress(a) {
    set({ addressId: a.id, location: { addressLine: a.addressLine, city: a.city ?? "", latitude: a.latitude, longitude: a.longitude }, saveAsLabel: "" });
  }

  const minSchedule = new Date(Date.now() + (options.scheduleMinLeadMinutes + 5) * 60000);
  const maxSchedule = new Date(Date.now() + options.scheduleMaxDays * 86400000);
  const position = loc.latitude != null ? { lat: loc.latitude, lng: loc.longitude } : null;

  return (
    <div className="space-y-6">
      <div>
        <p className="mb-1.5 text-sm font-medium">Where is the problem?<RequiredMark /></p>
        {addresses.length > 0 && (
          <div className="mb-3 flex flex-wrap gap-2">
            {addresses.map((a) => (
              <button
                key={a.id}
                type="button"
                aria-pressed={draft.addressId === a.id}
                onClick={() => chooseAddress(a)}
                className={`inline-flex min-h-11 max-w-full items-center gap-1.5 rounded-full border px-3.5 text-sm font-medium ${draft.addressId === a.id ? "border-brand-600 bg-brand-600 text-white" : "border-line bg-surface hover:border-brand-200"}`}
              >
                <MapPin aria-hidden="true" className="h-4 w-4 shrink-0" />
                <span className="truncate">{a.label}</span>
              </button>
            ))}
          </div>
        )}
        <Button variant="secondary" onClick={useCurrentLocation} loading={locating} className="mb-3 w-full sm:w-auto">
          <Crosshair aria-hidden="true" className="h-4 w-4" /> Use my current location
        </Button>
        <LocationPicker value={position} onChange={placePin} className="h-60 sm:h-72" />
        <p className="mt-1.5 text-xs text-ink-muted">Tap the map or drag the pin to the exact place.</p>
        {(geoError || errors.location) && <p className="mt-1 text-sm text-red-600">{geoError || errors.location}</p>}
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <TextField
          className="sm:col-span-2"
          label="Address" required
          hint="House, street, area — so the worker can find you"
          value={loc.addressLine}
          onChange={(e) => set({ location: { ...loc, addressLine: e.target.value }, addressId: null })}
          error={errors.addressLine}
        />
        <TextField label="City" value={loc.city} onChange={(e) => set({ location: { ...loc, city: e.target.value } })} />
      </div>

      {!draft.addressId && (
        <TextField
          className="sm:w-72"
          label="Save this address as (optional)"
          placeholder="e.g. Home"
          maxLength={40}
          value={draft.saveAsLabel}
          onChange={(e) => set({ saveAsLabel: e.target.value })}
        />
      )}

      <ChoiceChips
        label="How far should we look for providers?" required
        options={options.radiusOptionsKm.map((r) => ({ value: r, label: `${r} km` }))}
        value={draft.radiusKm}
        onChange={(radiusKm) => set({ radiusKm })}
      />

      <div className="space-y-3">
        <ChoiceChips
          label="When do you need it?" required
          options={[{ value: "ASAP", label: "As soon as possible" }, { value: "SCHEDULED", label: "Pick a time" }]}
          value={draft.preferredTime}
          onChange={(preferredTime) => set({ preferredTime })}
        />
        {draft.preferredTime === "SCHEDULED" && (
          <TextField
            className="sm:w-72"
            label="Date and time" required
            type="datetime-local"
            min={toLocalInput(minSchedule)}
            max={toLocalInput(maxSchedule)}
            value={draft.preferredAtLocal}
            onChange={(e) => set({ preferredAtLocal: e.target.value })}
            error={errors.preferredAt}
          />
        )}
      </div>

      <ChoiceChips
        label="How long should providers have to respond?" required
        options={options.responseWindowOptions.map((m) => ({ value: m, label: `${m} min` }))}
        value={draft.responseWindowMinutes}
        onChange={(responseWindowMinutes) => set({ responseWindowMinutes })}
        hint="Providers near you can send offers during this time."
      />
    </div>
  );
}
