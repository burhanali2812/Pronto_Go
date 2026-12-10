export default function Spinner({ className = "h-5 w-5", label }) {
  return (
    <span role={label ? "status" : undefined} className="inline-flex items-center gap-2">
      <span
        aria-hidden="true"
        className={`animate-spin rounded-full border-2 border-current border-r-transparent ${className}`}
      />
      {label && <span className="text-sm text-ink-secondary">{label}</span>}
    </span>
  );
}
