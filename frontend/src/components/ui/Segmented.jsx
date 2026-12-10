// Segmented control (tabs / filters). options: [{ value, label, count? }]
export default function Segmented({ options, value, onChange, label, className = "" }) {
  return (
    <div role="tablist" aria-label={label} className={`inline-flex max-w-full gap-1 overflow-x-auto rounded-lg border border-line bg-white p-1 ${className}`}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(o.value)}
            className={`inline-flex min-h-9 shrink-0 items-center gap-2 rounded-md px-3.5 text-sm font-semibold transition-colors ${active ? "bg-brand-600 text-white shadow-sm" : "text-ink-secondary hover:bg-page hover:text-ink"}`}
          >
            {o.label}
            {o.count != null && (
              <span className={`rounded px-1.5 text-[11px] leading-5 ${active ? "bg-white/20" : "bg-page text-ink-muted"}`}>{o.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}
