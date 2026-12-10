import { useId } from "react";

// Optional leading `icon` (lucide component) and `trailing` element (e.g. show-password button).
export default function TextField({ label, error, hint, className = "", as = "input", icon: Icon, trailing, ...props }) {
  const id = useId();
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  const Component = as;
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-ink">
        {label}
      </label>
      <div className="relative">
        {Icon && <Icon aria-hidden="true" className={`pointer-events-none absolute left-3.5 h-[18px] w-[18px] text-ink-muted ${as === "textarea" ? "top-3.5" : "top-1/2 -translate-y-1/2"}`} />}
        <Component
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={`block min-h-12 w-full rounded-md border bg-white py-2.5 text-base text-ink transition-colors placeholder:text-ink-muted/70 focus:border-brand-600 focus:ring-2 focus:ring-brand-600/10 focus:outline-none sm:text-sm ${Icon ? "pl-11" : "pl-3.5"} ${trailing ? "pr-12" : "pr-3.5"} ${error ? "border-red-400 bg-red-50/30" : "border-line"}`}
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
