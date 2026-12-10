import { Link } from "react-router";
import { BadgeCheck, Clock, FileWarning, MapPin, ShieldAlert } from "lucide-react";
import { useAuth } from "../../context/AuthContext.jsx";
import Card from "../../components/ui/Card.jsx";
import CategoryIcon from "../../components/CategoryIcon.jsx";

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

export default function ProviderHomePage() {
  const { user, provider } = useAuth();
  const v = VERIFICATION[provider.verificationStatus] ?? VERIFICATION.NOT_SUBMITTED;
  const Icon = v.icon;
  const needsSetup = provider.verificationStatus === "NOT_SUBMITTED" || provider.verificationStatus === "REJECTED";

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{provider.businessName || "Welcome to ProntoGo"}</h1>
        <p className="mt-1 text-ink-secondary">Signed in as {user.fullName}</p>
      </div>

      {needsSetup && <SetupCard setup={provider.setup} />}

      <Card>
        <div className="flex items-start gap-4">
          <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${v.tone}`}>
            <Icon aria-hidden="true" className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <h2 className="font-semibold">{v.title}</h2>
            <p className="mt-1 text-sm text-ink-secondary">{v.text}</p>
            {provider.verificationStatus === "REJECTED" && provider.verificationNote && (
              <p className="mt-2 rounded-lg bg-red-50 p-3 text-sm text-red-800">Reason: {provider.verificationNote}</p>
            )}
          </div>
        </div>
      </Card>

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
            <Link to="/provider/setup?step=business" className="inline-flex min-h-11 items-center rounded-lg border border-line px-4 text-sm font-semibold hover:bg-slate-50">
              Edit
            </Link>
          </div>
          <ul className="mt-3 flex flex-wrap gap-2">
            {provider.categories.map((c) => (
              <li key={c.id} className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs font-medium">
                <CategoryIcon name={c.icon} className="h-3.5 w-3.5" /> {c.name}
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
