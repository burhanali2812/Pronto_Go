// Placeholder shown while a page's code or data is loading — feels faster than a spinner.
export function ListSkeleton({ rows = 4, label = "Loading…" }) {
  return (
    <div role="status" aria-label={label} className="overflow-hidden rounded-[10px] border border-line bg-white shadow-card">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-4 border-b border-line px-5 py-4 last:border-b-0">
          <span className="skeleton h-11 w-11 shrink-0 !rounded-xl" />
          <span className="min-w-0 flex-1 space-y-2">
            <span className="skeleton block h-3.5 w-2/5" />
            <span className="skeleton block h-3 w-4/5" />
          </span>
        </div>
      ))}
      <span className="sr-only">{label}</span>
    </div>
  );
}

export default function PageSkeleton({ standalone = false }) {
  const body = (
    <div role="status" aria-label="Loading page" className="animate-page-in max-w-6xl space-y-6">
      <div className="space-y-3">
        <span className="skeleton block h-8 w-56" />
        <span className="skeleton block h-4 w-80 max-w-full" />
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <span key={i} className="skeleton block h-24 !rounded-[10px]" />
        ))}
      </div>
      <ListSkeleton rows={3} label="Loading page" />
    </div>
  );
  return standalone ? <div className="min-h-dvh bg-page p-6 sm:p-10">{body}</div> : body;
}
