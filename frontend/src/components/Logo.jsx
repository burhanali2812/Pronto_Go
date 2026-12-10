// PG mark: white rounded square, brand-coloured PG (CLAUDE.md §7). `light` for dark backgrounds, `compact` for top bars.
export default function Logo({ className = "", light = false, compact = false }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <span
        aria-hidden="true"
        className={`grid shrink-0 place-items-center rounded-[11px] border border-line bg-white font-extrabold tracking-[-0.06em] text-brand-600 shadow-card ${compact ? "h-9 w-9 text-[15px]" : "h-[39px] w-[39px] text-lg"}`}
      >
        PG
      </span>
      <span className={`font-extrabold tracking-[-0.04em] ${compact ? "text-xl" : "text-2xl"} ${light ? "text-white" : "text-ink"}`}>
        Pronto<span className={light ? "text-mint" : "text-brand-600"}>Go</span>
      </span>
    </span>
  );
}
