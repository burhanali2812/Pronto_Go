import { useId } from "react";
import RequiredMark from "./RequiredMark.jsx";

// Optional leading `icon` (lucide component) and `trailing` element (e.g. show-password button).
// `required` only marks the label with * (aria-required); the form's own validation still runs.
export default function TextField({ label, error, hint, className = "", as = "input", icon: Icon, trailing, required = false, ...props }) {
  const id = useId();
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  const Component = as;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-semibold text-ink">
        {label}
        {required && <RequiredMark />}
      </label>
      <div className="relative">
        {Icon && <Icon aria-hidden="true" className={`pointer-events-none absolute left-3.5 h-[18px] w-[18px] text-ink-muted ${as === "textarea" ? "top-3.5" : "top-1/2 -translate-y-1/2"}`} />}
        <Component
          id={id}
          aria-invalid={error ? true : undefined}
          aria-required={required || undefined}
          aria-describedby={describedBy}
          className={`block min-h-12 w-full rounded-2xl border bg-surface py-2.5 text-base text-ink shadow-[0_1px_2px_rgb(22_15_92/0.04)] transition-all placeholder:text-ink-muted/70 hover:border-brand-200 focus:border-brand-500 focus:ring-4 focus:ring-brand-100 focus:outline-none sm:text-sm ${Icon ? "pl-11" : "pl-3.5"} ${trailing ? "pr-12" : "pr-3.5"} ${error ? "border-red-400 bg-red-50/30" : "border-line/80"}`}
          {...props}
        />
        {trailing && <div className="absolute inset-y-0 right-0.5 flex items-center">{trailing}</div>}
      </div>
      {error ? (
        <p id={`${id}-error`} className="mt-1.5 text-sm text-red-600">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="mt-1.5 text-sm text-ink-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
