// Single-choice chip group (radius, response window, problem type).
export default function ChoiceChips({ label, options, value, onChange, error, hint }) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-medium">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => {
          const selected = o.value === value;
          return (
            <button
              key={String(o.value)}
              type="button"
              aria-pressed={selected}
              onClick={() => onChange(o.value)}
              className={`min-h-11 rounded-full border px-4 text-sm font-medium transition-colors ${selected ? "border-brand-600 bg-brand-600 text-white" : "border-line bg-white text-ink hover:border-brand-200"}`}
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
