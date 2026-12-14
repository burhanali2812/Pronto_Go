import RequiredMark from "./ui/RequiredMark.jsx";

// Single-choice chip group (radius, response window, problem type).
export default function ChoiceChips({ label, options, value, onChange, error, hint, required = false }) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-semibold">
        {label}
        {required && <RequiredMark />}
      </legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => {
          const selected = o.value === value;
          return (
            <button
              key={String(o.value)}
              type="button"
              aria-pressed={selected}
              onClick={() => onChange(o.value)}
              className={`min-h-11 rounded-full border px-4 text-sm font-semibold transition-all duration-200 ${selected ? "border-navy-900 bg-navy-900 text-white shadow-lift" : "border-line/80 bg-surface text-ink-secondary hover:-translate-y-px hover:border-brand-200 hover:text-ink"}`}
            >
              {o.label}
            </button>
          );
        })}
      </div>
      {hint && !error && <p className="mt-1.5 text-xs text-ink-muted">{hint}</p>}
      {error && <p className="mt-1.5 text-sm text-red-600">{error}</p>}
    </fieldset>
  );
}
