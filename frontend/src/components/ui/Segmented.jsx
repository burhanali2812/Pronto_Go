// Segmented control (tabs / filters). options: [{ value, label, count? }]
export default function Segmented({ options, value, onChange, label, className = "" }) {
  return (
    <div role="tablist" aria-label={label} className={`no-scrollbar inline-flex max-w-full gap-1 overflow-x-auto rounded-full border border-line/80 bg-surface p-1 shadow-card ${className}`}>
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(o.value)}
            className={`inline-flex min-h-9 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-semibold transition-all duration-200 ${active ? "bg-navy-900 text-white shadow-lift" : "text-ink-secondary hover:bg-page hover:text-ink"}`}
          >
            {o.label}
            {o.count != null && (
              <span className={`rounded-full px-1.5 text-[11px] leading-5 ${active ? "bg-lime text-lime-ink" : "bg-page text-ink-muted"}`}>{o.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}
