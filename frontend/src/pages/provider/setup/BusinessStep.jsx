import { useEffect, useRef, useState } from "react";
import { Crosshair, Lock } from "lucide-react";
import LocationPicker from "../../../components/map/LocationPicker.jsx";
import CategoryIcon from "../../../components/CategoryIcon.jsx";
import CategorySearch, { NoCategoryMatch, filterCategories } from "../../../components/CategorySearch.jsx";
import TextField from "../../../components/ui/TextField.jsx";
import RequiredMark from "../../../components/ui/RequiredMark.jsx";
import Button from "../../../components/ui/Button.jsx";
import Alert from "../../../components/ui/Alert.jsx";
import Spinner from "../../../components/ui/Spinner.jsx";
import { fetchCategories } from "../../../services/auth.service.js";
import { updateMyProvider } from "../../../services/provider.service.js";
import { reverseGeocode } from "../../../services/geocoding.service.js";
import { getErrorMessage, getFieldErrors } from "../../../services/api.js";

const RADIUS_OPTIONS = [3, 5, 10, 15, 20, 30];
const MAX_CATEGORIES = 5; // same limit as the backend

export default function BusinessStep({ provider, onSaved }) {
  const addressLocked = provider.verificationStatus === "APPROVED";
  const [categories, setCategories] = useState({ status: "loading", items: [] });
  const [categoryQuery, setCategoryQuery] = useState("");
  const [form, setForm] = useState({
    businessName: provider.businessName ?? "",
    categoryIds: provider.categories.map((c) => c.id),
    addressLine: provider.addressLine ?? "",
    city: provider.city ?? "",
    coverageRadiusKm: provider.coverageRadiusKm ?? 10,
  });
  const [position, setPosition] = useState(
    provider.latitude != null ? { lat: provider.latitude, lng: provider.longitude } : null,
  );
  const [locating, setLocating] = useState(false);
  const [lookingUp, setLookingUp] = useState(false);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const lookupAbort = useRef(null);

  useEffect(() => {
    fetchCategories()
      .then((items) => setCategories({ status: "ready", items }))
      .catch(() => setCategories({ status: "error", items: [] }));
  }, []);

  const set = (field, value) => setForm((f) => ({ ...f, [field]: value }));

  // Fill the address from the pin to save typing; the provider can still edit it.
  async function placePin(next) {
    if (addressLocked) return;
    setPosition(next);
    lookupAbort.current?.abort();
    const controller = new AbortController();
    lookupAbort.current = controller;
    setLookingUp(true);
    try {
      const found = await reverseGeocode(next.lat, next.lng, controller.signal);
      setForm((f) => ({ ...f, addressLine: found.addressLine || f.addressLine, city: found.city || f.city }));
    } catch {
      // Lookup is a convenience only; manual entry still works.
    } finally {
      if (lookupAbort.current === controller) setLookingUp(false);
    }
  }

  function useMyLocation() {
    if (!navigator.geolocation) return setFormError("Your browser cannot share location. Tap the map to place your shop.");
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        placePin({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      },
      () => {
        setLocating(false);
        setFormError("Location permission was denied. Tap the map to place your shop instead.");
      },
      { enableHighAccuracy: true, timeout: 15000 },
    );
  }

  function toggleCategory(id) {
    if (form.categoryIds.includes(id)) set("categoryIds", form.categoryIds.filter((c) => c !== id));
    else if (form.categoryIds.length < MAX_CATEGORIES) set("categoryIds", [...form.categoryIds, id]);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const next = {};
    if (form.businessName.trim().length < 2) next.businessName = "Enter your business name";
    if (form.categoryIds.length === 0) next.categoryIds = "Choose at least one service";
    if (!position) next.location = "Place your shop on the map";
    if (form.addressLine.trim().length < 5) next.addressLine = "Enter the full shop address, as on your utility bill";
    setErrors(next);
    setFormError("");
    if (Object.keys(next).length) return;

    const body = { businessName: form.businessName, categoryIds: form.categoryIds, coverageRadiusKm: form.coverageRadiusKm };
    if (!addressLocked) Object.assign(body, { addressLine: form.addressLine, city: form.city, latitude: position.lat, longitude: position.lng });

    setSaving(true);
    try {
      onSaved(await updateMyProvider(body));
    } catch (error) {
      setErrors(getFieldErrors(error));
      setFormError(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6">
      <Alert type="error">{formError}</Alert>

      <TextField label="Business name" required autoComplete="organization" value={form.businessName} onChange={(e) => set("businessName", e.target.value)} error={errors.businessName} />

      <fieldset>
        <legend className="mb-1.5 flex w-full items-center justify-between gap-2 text-sm font-medium">
          <span>Services you offer<RequiredMark /></span>
          <span className={`text-xs ${form.categoryIds.length >= MAX_CATEGORIES ? "font-semibold text-brand-700" : "text-ink-muted"}`}>
            {form.categoryIds.length} of {MAX_CATEGORIES} chosen
          </span>
        </legend>
        <p className="mb-2 text-xs text-ink-muted">Choose up to {MAX_CATEGORIES} services your business is best at.</p>
        {categories.status === "loading" && <Spinner label="Loading services…" />}
        {categories.status === "error" && <Alert type="error">Could not load services. Refresh the page to try again.</Alert>}
        {categories.status === "ready" && (
          <CategorySearch value={categoryQuery} onChange={setCategoryQuery} />
        )}
        {categories.status === "ready" && categoryQuery.trim() && filterCategories(categories.items, categoryQuery).length === 0 && (
          <div className="mb-2.5">
            <NoCategoryMatch query={categoryQuery} onClear={() => setCategoryQuery("")} />
          </div>
        )}
        {categories.status === "ready" && (
          <div className="flex flex-wrap gap-2">
            {filterCategories(categories.items, categoryQuery, form.categoryIds).map((c) => {
              const selected = form.categoryIds.includes(c.id);
              const full = !selected && form.categoryIds.length >= MAX_CATEGORIES;
              return (
                <button
                  key={c.id}
                  type="button"
                  aria-pressed={selected}
                  disabled={full}
                  title={full ? `You can choose up to ${MAX_CATEGORIES} services. Remove one to pick this.` : undefined}
                  onClick={() => toggleCategory(c.id)}
                  className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-3.5 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-45 ${selected ? "border-brand-600 bg-brand-600 text-white" : "border-line bg-surface text-ink hover:border-brand-200"}`}
                >
                  <CategoryIcon name={c.icon} className="h-4 w-4" />
                  {c.name}
                </button>
              );
            })}
          </div>
        )}
        {(errors.categoryIds) && <p className="mt-1.5 text-sm text-red-600">{errors.categoryIds}</p>}
      </fieldset>

      <div>
        <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-medium">Shop location<RequiredMark /></p>
          {addressLocked ? (
            <span className="inline-flex items-center gap-1 text-xs text-ink-muted">
              <Lock aria-hidden="true" className="h-3.5 w-3.5" /> Verified — contact support to change
            </span>
          ) : (
            <Button variant="secondary" onClick={useMyLocation} loading={locating} className="min-h-10 py-2 text-xs">
              <Crosshair aria-hidden="true" className="h-4 w-4" /> Use my current location
            </Button>
          )}
        </div>
        <LocationPicker value={position} onChange={placePin} className={`h-64 sm:h-80 ${addressLocked ? "pointer-events-none opacity-80" : ""}`} />
        <p className="mt-1.5 text-xs text-ink-muted">{addressLocked ? "" : "Tap the map or drag the pin to your shop."}</p>
        {errors.location && <p className="mt-1 text-sm text-red-600">{errors.location}</p>}
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <TextField
          className="sm:col-span-2"
          label="Shop address" required
          hint={lookingUp ? "Finding address…" : "Write it the same way it appears on your utility bill."}
          value={form.addressLine}
          disabled={addressLocked}
          onChange={(e) => set("addressLine", e.target.value)}
          error={errors.addressLine}
        />
        <TextField label="City" value={form.city} disabled={addressLocked} onChange={(e) => set("city", e.target.value)} error={errors.city} />
      </div>

      <div>
        <label htmlFor="radius" className="mb-1.5 block text-sm font-medium">
          How far will you travel for jobs?<RequiredMark />
        </label>
        <select
          id="radius"
          value={form.coverageRadiusKm}
          onChange={(e) => set("coverageRadiusKm", Number(e.target.value))}
          className="block min-h-11 w-full rounded-2xl border border-line/80 bg-surface px-3.5 text-base sm:w-48 sm:text-sm"
        >
          {RADIUS_OPTIONS.map((r) => (
            <option key={r} value={r}>
              Up to {r} km
            </option>
          ))}
        </select>
      </div>

      <Button type="submit" fullWidth loading={saving} className="sm:w-auto">
        Save and continue
      </Button>
    </form>
  );
}
