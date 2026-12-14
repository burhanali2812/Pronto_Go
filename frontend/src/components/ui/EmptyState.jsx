// Friendly empty state: illustrated icon (rings, floating dots), title, one line of help and an optional action.
export default function EmptyState({ icon: Icon, title, text, action, tone = "bg-brand-50 text-brand-600", className = "" }) {
  return (
    <div className={`relative animate-rise overflow-hidden rounded-3xl border border-line/70 bg-surface px-6 py-14 text-center shadow-card ${className}`}>
      <div aria-hidden="true" className="bg-dots fade-mask-b pointer-events-none absolute inset-x-0 top-0 h-40 opacity-60" />
      {Icon && (
        <div aria-hidden="true" className="relative mx-auto grid h-28 w-28 place-items-center">
          <span className="absolute inset-0 rounded-full border border-dashed border-line motion-safe:animate-spin-slow" />
          <span className="absolute inset-3 rounded-full bg-brand-50" />
          <span className="absolute top-2 right-3 h-2.5 w-2.5 rounded-full bg-sky motion-safe:animate-float" />
          <span className="absolute bottom-4 left-2 h-2 w-2 rounded-full bg-lime motion-safe:animate-float-slow" />
          <span className="absolute top-8 left-0 h-1.5 w-1.5 rounded-full bg-brand-400 motion-safe:animate-float" />
          <span className={`relative grid h-14 w-14 place-items-center rounded-2xl shadow-card ring-4 ring-surface ${tone}`}>
            <Icon className="h-7 w-7" />
          </span>
        </div>
      )}
      <p className="relative mt-4 text-lg font-extrabold tracking-tight">{title}</p>
      {text && <p className="relative mx-auto mt-1 max-w-sm text-sm text-ink-muted">{text}</p>}
      {action && <div className="relative mt-5 flex justify-center">{action}</div>}
    </div>
  );
}
