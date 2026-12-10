import Spinner from "./Spinner.jsx";

const VARIANTS = {
  primary: "bg-brand-600 text-white shadow-brand hover:bg-brand-700 disabled:bg-brand-600/60 disabled:shadow-none",
  secondary: "border border-line bg-white text-ink hover:bg-page disabled:text-ink-muted",
  ghost: "text-ink-secondary hover:bg-page hover:text-ink",
  danger: "bg-red-600 text-white hover:bg-red-700 disabled:bg-red-600/60",
};

export default function Button({
  variant = "primary",
  loading = false,
  fullWidth = false,
  className = "",
  children,
  disabled,
  type = "button",
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold transition-colors disabled:cursor-not-allowed ${VARIANTS[variant]} ${fullWidth ? "w-full" : ""} ${className}`}
      {...props}
    >
      {loading && <Spinner className="h-4 w-4" />}
      {children}
    </button>
  );
}
