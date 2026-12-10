import { Link } from "react-router";
import { BadgeCheck, Clock, FileWarning, ShieldAlert } from "lucide-react";
import { useAuth } from "../../context/AuthContext.jsx";
import Card from "../../components/ui/Card.jsx";

const VERIFICATION = {
  NOT_SUBMITTED: {
    icon: FileWarning,
    tone: "bg-amber-50 text-amber-700",
    title: "Verification not submitted",
    text: "You will receive customer requests only after your business is verified. Document upload is coming in the next update.",
  },
  PENDING: {
    icon: Clock,
    tone: "bg-brand-50 text-brand-700",
    title: "Verification under review",
    text: "An administrator is reviewing your documents. You will be notified when a decision is made.",
  },
  APPROVED: {
    icon: BadgeCheck,
    tone: "bg-emerald-50 text-teal",
    title: "Verified business",
    text: "Your business is verified and can receive eligible customer requests.",
  },
  REJECTED: {
    icon: ShieldAlert,
    tone: "bg-red-50 text-red-700",
    title: "Verification rejected",
    text: "Please review the reason below and resubmit your documents.",
  },
};

export default function ProviderHomePage() {
  const { user, provider } = useAuth();
  const v = VERIFICATION[provider?.verificationStatus] ?? VERIFICATION.NOT_SUBMITTED;
  const Icon = v.icon;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{provider?.businessName ?? "Your business"}</h1>
        <p className="mt-1 text-ink-secondary">Signed in as {user.fullName}</p>
      </div>

      <Card>
        <div className="flex items-start gap-4">
          <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl ${v.tone}`}>
            <Icon aria-hidden="true" className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <h2 className="font-semibold">{v.title}</h2>
            <p className="mt-1 text-sm text-ink-secondary">{v.text}</p>
            {provider?.verificationStatus === "REJECTED" && provider.verificationNote && (
              <p className="mt-2 rounded-lg bg-red-50 p-3 text-sm text-red-800">Reason: {provider.verificationNote}</p>
            )}
          </div>
        </div>
      </Card>

      <Card>
        <h2 className="font-semibold">Business details</h2>
        <p className="mt-1 text-sm text-ink-secondary">Keep your business name, phone and address up to date.</p>
        <Link
          to="/profile"
          className="mt-4 inline-flex min-h-11 items-center rounded-lg border border-line px-4 text-sm font-semibold hover:bg-slate-50"
        >
          Edit business details
        </Link>
      </Card>
    </div>
  );
}
