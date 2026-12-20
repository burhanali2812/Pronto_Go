import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { fetchCategories } from "../../../services/auth.service.js";
import { createRequest, fetchAddresses, fetchRequestOptions, getRequest } from "../../../services/request.service.js";
import { getErrorMessage, getFieldErrors } from "../../../services/api.js";
import Card from "../../../components/ui/Card.jsx";
import Alert from "../../../components/ui/Alert.jsx";
import Button from "../../../components/ui/Button.jsx";
import Spinner from "../../../components/ui/Spinner.jsx";
import PageHeader from "../../../components/ui/PageHeader.jsx";
import { BadgeCheck, Check, HandCoins, ListChecks, Sparkles, Timer } from "lucide-react";
import EmptyState from "../../../components/ui/EmptyState.jsx";
import ProblemStep from "./ProblemStep.jsx";
import LocationStep from "./LocationStep.jsx";
import ReviewStep from "./ReviewStep.jsx";
import { copyPhotos, draftFromRequest } from "./copyRequest.js";

const STEPS = ["Problem", "Where & when", "Review"];
const STEP_HINTS = ["Service, description and photos", "Address, search area and timing", "Check everything, then send"];

function validate(step, draft, options) {
  const e = {};
  if (step === 0) {
    if (draft.services.length === 0) e.services = "Choose a service";
    if (draft.description.trim().length < options.descriptionMin) e.description = `Describe the problem in at least ${options.descriptionMin} characters`;
    if (draft.photos.some((p) => !p.id && !p.error)) e.photos = "Please wait for your photos to finish uploading";
  }
  if (step === 1) {
    if (draft.location.latitude == null) e.location = "Set the location on the map";
    if (draft.location.addressLine.trim().length < 3) e.addressLine = "Enter the address";
    if (draft.preferredTime === "SCHEDULED") {
      const at = new Date(draft.preferredAtLocal);
      if (!draft.preferredAtLocal || Number.isNaN(at.getTime())) e.preferredAt = "Choose a date and time";
      else if (at.getTime() < Date.now() + options.scheduleMinLeadMinutes * 60000) e.preferredAt = `Choose a time at least ${options.scheduleMinLeadMinutes} minutes from now`;
    }
  }
  return e;
}

export default function NewRequestPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [data, setData] = useState({ status: "loading", categories: [], options: null, addresses: [], error: "" });
  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [copied, setCopied] = useState(null); // sending a past request again (?from=id): "ok" | "failed"
  const [draft, setDraft] = useState({
    services: [], // [{ categoryId, serviceId }], main service first
    description: "",
    usedVoice: false,
    voiceNotice: false,
    voiceText: "",
    voiceRoman: "",
    photos: [],
    addressId: null,
    location: { addressLine: "", city: "", latitude: null, longitude: null },
    saveAsLabel: "",
    radiusKm: 5,
    preferredTime: "ASAP",
    preferredAtLocal: "",
    responseWindowMinutes: 10,
  });
  const photosRef = useRef(draft.photos);
  photosRef.current = draft.photos;

  // Photo previews are used on the Problem and Review steps, so they are released when the page closes.
  useEffect(() => () => photosRef.current.forEach((p) => URL.revokeObjectURL(p.preview)), []);

  useEffect(() => {
    let on = true;
    const from = params.get("from");
    Promise.all([fetchCategories(), fetchRequestOptions(), fetchAddresses().catch(() => []), from ? getRequest(from).catch(() => null) : null])
      .then(([categories, options, addresses, past]) => {
        if (!on) return;
        setData({ status: "ready", categories, options, addresses, error: "" });
        const preset = categories.find((c) => c.slug === params.get("category"));
        const def = addresses.find((a) => a.isDefault);
        setDraft((d) => ({
          ...d,
          services: preset ? [{ categoryId: preset.id, serviceId: undefined }] : d.services,
          radiusKm: options.defaultRadiusKm,
          responseWindowMinutes: options.defaultResponseWindow,
          ...(def && { addressId: def.id, location: { addressLine: def.addressLine, city: def.city ?? "", latitude: def.latitude, longitude: def.longitude } }),
          ...(past && draftFromRequest(past, { categories, options, addresses })),
        }));
        setCopied(from ? (past ? "ok" : "failed") : null);
        // Photos are not copied when the form will not open (already at the active-request limit).
        if (past?.images.length && options.activeRequests < options.maxActiveRequests) {
          copyPhotos(past.images.slice(0, options.maxImages), (fn) => setDraft((d) => ({ ...d, photos: fn(d.photos) })));
        }
      })
      .catch((error) => on && setData((d) => ({ ...d, status: "error", error: getErrorMessage(error) })));
    return () => {
      on = false;
    };
  }, [params]);

  function goTo(next) {
    setErrors({});
    setSubmitError("");
    setStep(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function next() {
    const e = validate(step, draft, data.options);
    setErrors(e);
    if (Object.keys(e).length === 0) goTo(step + 1);
  }

  async function submit() {
    setSubmitting(true);
    setSubmitError("");
    try {
      const body = {
        services: draft.services.map((s) => ({ categoryId: s.categoryId, serviceId: s.serviceId ?? null })),
        description: draft.description.trim(),
        usedVoice: draft.usedVoice,
        location: {
          addressLine: draft.location.addressLine.trim(),
          city: draft.location.city,
          latitude: draft.location.latitude,
          longitude: draft.location.longitude,
          ...(draft.saveAsLabel.trim() && !draft.addressId && { saveAsLabel: draft.saveAsLabel.trim() }),
        },
        radiusKm: draft.radiusKm,
        responseWindowMinutes: draft.responseWindowMinutes,
        preferredTime: draft.preferredTime,
        preferredAt: draft.preferredTime === "SCHEDULED" ? new Date(draft.preferredAtLocal).toISOString() : null,
        imageIds: draft.photos.filter((p) => p.id).map((p) => p.id),
      };
      const request = await createRequest(body);
      navigate(`/app/requests/${request.id}`, { replace: true, state: { justCreated: true } });
    } catch (error) {
      const fields = getFieldErrors(error);
      setSubmitError(getErrorMessage(error));
      setErrors(fields);
      setSubmitting(false);
    }
  }

  if (data.status === "loading") {
    return (
      <div className="py-12 text-center text-brand-600">
        <Spinner label="Loading…" />
      </div>
    );
  }
  if (data.status === "error") return <Alert type="error">{data.error}</Alert>;
  // Only a few requests may be active at once; say so before the customer fills in the form.
  if (data.options.activeRequests >= data.options.maxActiveRequests) {
    return (
      <div className="max-w-2xl">
        <PageHeader icon={Sparkles} title="Request a service" />
        <EmptyState
          icon={ListChecks}
          tone="bg-peach text-peach-ink"
          title={`You already have ${data.options.maxActiveRequests} active requests`}
          text="You can have only this many requests at a time, including ones that are searching, waiting or being worked on. Cancel one, or wait until a job is finished, to send a new request."
          action={<Button onClick={() => navigate("/app/requests")}>See my requests</Button>}
        />
      </div>
    );
  }

  return (
    <div className="max-w-6xl">
      <PageHeader icon={Sparkles}
        title="Request a service" subtitle={`Step ${step + 1} of 3 · ${STEPS[step]}`} className="!mb-4" />
      <div className="mb-5 flex gap-1.5 lg:hidden" aria-hidden="true">
        {STEPS.map((s, i) => (
          <span key={s} className={`h-1.5 flex-1 rounded-full ${i <= step ? "bg-brand-600" : "bg-line"}`} />
        ))}
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
      <aside className="hidden space-y-5 lg:sticky lg:top-24 lg:order-2 lg:block">
        <ol aria-label="Request steps" className="rounded-3xl border border-line/70 bg-surface p-5 shadow-card">
          {STEPS.map((label, i) => {
            const done = i < step;
            const active = i === step;
            return (
              <li key={label} aria-current={active ? "step" : undefined} className="relative flex gap-3 pb-5 last:pb-0">
                {i < STEPS.length - 1 && <span aria-hidden="true" className={`absolute top-8 bottom-1 left-[13px] w-px ${done ? "bg-brand-600" : "bg-line"}`} />}
                <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-bold ${done ? "bg-brand-600 text-white" : active ? "bg-brand-50 text-brand-700 ring-2 ring-brand-600" : "bg-page text-ink-muted"}`}>
                  {done ? <Check aria-hidden="true" className="h-3.5 w-3.5" /> : i + 1}
                </span>
                <span>
                  <span className={`block text-sm font-semibold ${active || done ? "text-ink" : "text-ink-muted"}`}>{label}</span>
                  <span className="block text-xs text-ink-muted">{STEP_HINTS[i]}</span>
                </span>
              </li>
            );
          })}
        </ol>
        <div className="rounded-3xl border border-line/70 bg-surface p-5 shadow-card">
          <p className="text-sm font-semibold">What happens next</p>
          <ul className="mt-3 space-y-3 text-sm text-ink-secondary">
            <li className="flex gap-2.5">
              <BadgeCheck aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-mint-700" /> Only verified providers near you see your request.
            </li>
            <li className="flex gap-2.5">
              <Timer aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-mint-700" /> Offers arrive while your request is open.
            </li>
            <li className="flex gap-2.5">
              <HandCoins aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-mint-700" /> You choose an offer. Pay in cash after the work.
            </li>
          </ul>
        </div>
      </aside>

      <div className="min-w-0 space-y-5 lg:order-1">
      {step === 0 && copied === "ok" && (
        <Alert type="info" title="We filled this in from your earlier request">
          Check it, change anything you need, then send it again.
        </Alert>
      )}
      {step === 0 && copied === "failed" && <Alert type="error">We could not open your earlier request. Please fill in the form.</Alert>}
      <Card>
        {step === 0 && <ProblemStep draft={draft} setDraft={setDraft} categories={data.categories} options={data.options} errors={errors} />}
        {step === 1 && <LocationStep draft={draft} setDraft={setDraft} addresses={data.addresses} options={data.options} errors={errors} />}
        {step === 2 && <ReviewStep draft={draft} categories={data.categories} goTo={goTo} />}
        {errors.photos && <p className="mt-3 text-sm text-red-600">{errors.photos}</p>}
        <Alert type="error" className="mt-4">{submitError}</Alert>
      </Card>

      <div className="sticky bottom-16 z-10 -mx-4 flex gap-3 border-t border-line bg-page/95 px-4 py-3 backdrop-blur md:static md:mx-0 md:border-0 md:bg-transparent md:p-0">
        {step > 0 && (
          <Button variant="secondary" onClick={() => goTo(step - 1)} disabled={submitting} className="flex-1 md:flex-none">
            Back
          </Button>
        )}
        {step < 2 ? (
          <Button onClick={next} className="flex-1 md:flex-none">
            Continue
          </Button>
        ) : (
          <Button onClick={submit} loading={submitting} className="flex-1 md:flex-none">
            {submitting ? "Sending…" : "Send request"}
          </Button>
        )}
      </div>
      </div>
      </div>
    </div>
  );
}
