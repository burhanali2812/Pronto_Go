import { useState } from "react";
import { Link, useSearchParams } from "react-router";
import { BadgeCheck, Check, Clock, RefreshCw, Settings2 } from "lucide-react";
import { useAuth } from "../../../context/AuthContext.jsx";
import Card from "../../../components/ui/Card.jsx";
import Alert from "../../../components/ui/Alert.jsx";
import Button from "../../../components/ui/Button.jsx";
import VerificationChecks from "../../../components/VerificationChecks.jsx";
import BusinessStep from "./BusinessStep.jsx";
import VerificationStep from "./VerificationStep.jsx";
import PageHeader from "../../../components/ui/PageHeader.jsx";
import { useVerificationUpdates } from "../../../hooks/useVerificationUpdates.js";

const STEPS = [
  { label: "Business", hint: "Services, shop location and area" },
  { label: "Verification", hint: "CNIC and shop utility bill" },
];

function initialStep(provider) {
  if (!provider.setup.businessComplete) return 0;
  if (provider.verificationStatus === "APPROVED" || provider.verificationStatus === "PENDING") return 2;
  return 1;
}

function StepIndicator({ current }) {
  return (
    <ol className="grid grid-cols-2 gap-3" aria-label="Setup progress">
      {STEPS.map(({ label, hint }, i) => {
        const done = i < current;
        const active = i === current;
        return (
          <li
            key={label}
            aria-current={active ? "step" : undefined}
            className={`flex items-center gap-3 rounded-3xl border bg-surface p-3 sm:p-4 ${active ? "border-brand-600 ring-1 ring-brand-600" : "border-line"}`}
          >
            <span
              className={`grid h-9 w-9 shrink-0 place-items-center rounded-full text-sm font-bold ${done ? "bg-teal text-white" : active ? "bg-brand-600 text-white" : "bg-page text-ink-muted"}`}
            >
              {done ? <Check aria-hidden="true" className="h-4 w-4" /> : i + 1}
            </span>
            <span className="min-w-0">
              <span className="block text-[11px] font-semibold tracking-wide text-ink-muted uppercase">Step {i + 1}</span>
              <span className={`block text-sm font-semibold ${active ? "text-ink" : "text-ink-secondary"}`}>{label}</span>
              <span className="hidden text-xs text-ink-muted sm:block">{hint}</span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

function Result({ provider, onFix }) {
  const approved = provider.verificationStatus === "APPROVED";
  const checking = provider.verificationChecking; // documents still being read; updates live
  return (
    <div className="space-y-5">
      <div className="text-center" aria-live="polite">
        {approved ? (
          <BadgeCheck aria-hidden="true" className="mx-auto h-14 w-14 text-teal" />
        ) : checking ? (
          <RefreshCw aria-hidden="true" className="mx-auto h-14 w-14 animate-spin text-brand-600" />
        ) : (
          <Clock aria-hidden="true" className="mx-auto h-14 w-14 text-brand-600" />
        )}
        <h2 className="mt-3 text-xl font-bold">{approved ? "Your business is verified" : checking ? "Checking your documents" : "Sent for review"}</h2>
        <p className="mx-auto mt-1 max-w-md text-sm text-ink-secondary">
          {approved
            ? "You can now receive customer requests in your service area."
            : provider.verificationNote || "An admin will review your documents."}
        </p>
      </div>
      {!approved && !checking && <VerificationChecks checks={provider.verificationChecks} />}
      <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
        <Link to="/provider" className="inline-flex min-h-11 items-center justify-center rounded-full bg-brand-600 px-5 shadow-brand transition-all hover:-translate-y-px text-sm font-semibold text-white hover:bg-brand-700 dark:hover:bg-brand-500">
          Go to dashboard
        </Link>
        {!approved && !checking && (
          <Button variant="secondary" onClick={onFix}>
            Fix details and resubmit
          </Button>
        )}
      </div>
    </div>
  );
}

export default function ProviderSetupPage() {
  const { user, provider, setSession } = useAuth();
  const [params] = useSearchParams();
  const [step, setStep] = useState(() => (params.get("step") === "business" ? 0 : initialStep(provider)));
  useVerificationUpdates();

  function handleSaved(updated, { stay } = {}) {
    setSession((s) => ({ ...s, provider: updated }));
    if (stay) return;
    setStep((current) => (current === 0 ? (updated.verificationStatus === "APPROVED" ? 2 : 1) : 2));
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  return (
    <div className="max-w-4xl space-y-5">
      <PageHeader icon={Settings2} title="Set up your business" subtitle="Two short steps, then you can start receiving jobs." />

      {step < 2 && <StepIndicator current={step} />}

      {provider.verificationStatus === "REJECTED" && step < 2 && (
        <Alert type="error" title="Verification was rejected">
          {provider.verificationNote}
        </Alert>
      )}

      <Card>
        {step === 0 && <BusinessStep provider={provider} onSaved={handleSaved} />}
        {step === 1 && (
          <>
            <VerificationStep provider={provider} userName={user.fullName} onSaved={handleSaved} />
            <button type="button" onClick={() => setStep(0)} className="mt-4 min-h-11 text-sm font-medium text-ink-secondary hover:text-ink">
              ← Back to business details
            </button>
          </>
        )}
        {step === 2 && <Result provider={provider} onFix={() => setStep(1)} />}
      </Card>
    </div>
  );
}
