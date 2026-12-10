import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { fetchCategories } from "../../../services/auth.service.js";
import { createRequest, fetchAddresses, fetchRequestOptions } from "../../../services/request.service.js";
import { getErrorMessage, getFieldErrors } from "../../../services/api.js";
import Card from "../../../components/ui/Card.jsx";
import Alert from "../../../components/ui/Alert.jsx";
import Button from "../../../components/ui/Button.jsx";
import Spinner from "../../../components/ui/Spinner.jsx";
import ProblemStep from "./ProblemStep.jsx";
import LocationStep from "./LocationStep.jsx";
import ReviewStep from "./ReviewStep.jsx";

const STEPS = ["Problem", "Where & when", "Review"];

function validate(step, draft, options) {
  const e = {};
  if (step === 0) {
    if (!draft.categoryId) e.categoryId = "Choose a service";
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
  const [draft, setDraft] = useState({
    categoryId: undefined,
    serviceId: undefined,
    description: "",
    usedVoice: false,
    voiceNotice: false,
    photos: [],
    addressId: null,
    location: { addressLine: "", city: "", latitude: null, longitude: null },
    saveAsLabel: "",
    radiusKm: 5,
    preferredTime: "ASAP",
    preferredAtLocal: "",
    responseWindowMinutes: 10,
  });

  useEffect(() => {
    Promise.all([fetchCategories(), fetchRequestOptions(), fetchAddresses().catch(() => [])])
      .then(([categories, options, addresses]) => {
        setData({ status: "ready", categories, options, addresses, error: "" });
        const preset = categories.find((c) => c.slug === params.get("category"));
        const def = addresses.find((a) => a.isDefault);
        setDraft((d) => ({
          ...d,
          categoryId: preset?.id ?? d.categoryId,
          radiusKm: options.defaultRadiusKm,
          responseWindowMinutes: options.defaultResponseWindow,
          ...(def && { addressId: def.id, location: { addressLine: def.addressLine, city: def.city ?? "", latitude: def.latitude, longitude: def.longitude } }),
        }));
      })
      .catch((error) => setData((d) => ({ ...d, status: "error", error: getErrorMessage(error) })));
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
        categoryId: draft.categoryId,
        serviceId: draft.serviceId ?? null,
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

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Request a service</h1>
        <p className="mt-1 text-sm text-ink-secondary">
          Step {step + 1} of 3 · {STEPS[step]}
        </p>
        <div className="mt-3 flex gap-1.5" aria-hidden="true">
          {STEPS.map((s, i) => (
            <span key={s} className={`h-1.5 flex-1 rounded-full ${i <= step ? "bg-brand-600" : "bg-slate-200"}`} />
          ))}
        </div>
      </div>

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
  );
}
