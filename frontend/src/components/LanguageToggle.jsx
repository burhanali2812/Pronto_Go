const OPTIONS = [
  { value: "ROMAN_URDU", label: "Roman Urdu" },
  { value: "URDU", label: "اردو" },
];

// Segmented switch between Urdu script and Roman Urdu descriptions.
export default function LanguageToggle({ value, onChange, disabled, label = "Description language" }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-lg border border-line bg-white p-1">
      {OPTIONS.map((o) => {
        const selected = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={selected}
            disabled={disabled}
            onClick={() => !selected && onChange(o.value)}
            lang={o.value === "URDU" ? "ur" : "en"}
            className={`min-h-9 rounded-md px-3 text-sm font-medium disabled:opacity-60 ${selected ? "bg-brand-600 text-white" : "text-ink-secondary hover:bg-slate-100"}`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

// Picks the version for the chosen language; falls back to what the customer wrote.
// eslint-disable-next-line react-refresh/only-export-components
export function pickDescription(descriptions, language) {
  const preferred = language === "URDU" ? descriptions.urdu : descriptions.roman;
  return preferred || descriptions.original;
}
