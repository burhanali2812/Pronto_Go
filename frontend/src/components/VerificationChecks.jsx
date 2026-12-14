import { CheckCircle2, HelpCircle, XCircle } from "lucide-react";

const LABELS = { name: "Name on CNIC", cnicNumber: "CNIC number", address: "Shop address on bill" };
const ICON = {
  MATCH: { Icon: CheckCircle2, tone: "text-teal", text: "Matched" },
  MISMATCH: { Icon: XCircle, tone: "text-red-600", text: "Did not match" },
  UNREADABLE: { Icon: HelpCircle, tone: "text-peach-ink", text: "Could not read" },
};

// Shows the automatic check results (provider and admin views).
export default function VerificationChecks({ checks }) {
  if (!checks) return null;
  return (
    <ul className="divide-y divide-line rounded-2xl border border-line/70 bg-surface">
      {Object.entries(LABELS).map(([key, label]) => {
        const c = checks[key];
        if (!c) return null;
        const { Icon, tone, text } = ICON[c.status] ?? ICON.UNREADABLE;
        return (
          <li key={key} className="flex items-start gap-3 p-3">
            <Icon aria-hidden="true" className={`mt-0.5 h-5 w-5 shrink-0 ${tone}`} />
            <div className="min-w-0">
              <p className="text-sm font-semibold">
                {label}: <span className={tone}>{text}</span>
              </p>
              <p className="text-xs text-ink-secondary">{c.detail}</p>
              {c.extracted && <p className="mt-0.5 text-xs text-ink-muted">Read from photo: {c.extracted.join(", ")}</p>}
              {typeof c.score === "number" && <p className="mt-0.5 text-xs text-ink-muted">Match score: {Math.round(c.score * 100)}%</p>}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
