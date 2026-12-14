const OPTIONS = [
  { value: "ROMAN_URDU", label: "Roman Urdu" },
  { value: "URDU", label: "اردو" },
];

// Segmented switch between Urdu script and Roman Urdu descriptions.
export default function LanguageToggle({ value, onChange, disabled, label = "Description language" }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-full border border-line/70 bg-surface p-1 shadow-card">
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
            className={`min-h-9 rounded-full px-4 text-sm font-semibold transition-colors disabled:opacity-60 ${selected ? "bg-navy-900 text-white" : "text-ink-secondary hover:bg-page"}`}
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
