export default function Logo({ className = "" }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <span
        aria-hidden="true"
        className="grid h-9 w-9 place-items-center rounded-xl border border-line bg-white text-sm font-extrabold text-brand-600 shadow-sm"
      >
        PG
      </span>
      <span className="text-lg font-bold tracking-tight text-ink">ProntoGo</span>
    </span>
  );
}
