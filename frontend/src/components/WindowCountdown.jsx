import { Timer } from "lucide-react";
import { useCountdown } from "../hooks/useCountdown.js";

export default function WindowCountdown({ endsAt, isOpen = true }) {
  const countdown = useCountdown(isOpen ? endsAt : null);
  if (!isOpen || !countdown || countdown.seconds === 0) {
    return <span className="inline-flex items-center gap-1 text-sm font-medium text-ink-muted">Closed</span>;
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-sm font-medium text-amber-700 tabular-nums">
      <Timer aria-hidden="true" className="h-4 w-4" /> {countdown.label}
    </span>
  );
}
