import Spinner from "./Spinner.jsx";

const VARIANTS = {
  primary: "bg-brand-600 text-white shadow-brand hover:bg-brand-700 dark:hover:bg-brand-500 hover:-translate-y-px active:translate-y-0 disabled:bg-brand-600/60 disabled:shadow-none disabled:translate-y-0",
  dark: "bg-navy-900 text-white hover:bg-navy-800 hover:-translate-y-px active:translate-y-0 disabled:bg-navy-900/60",
  secondary: "border border-line bg-surface text-ink hover:border-brand-200 hover:bg-brand-50/50 disabled:text-ink-muted",
  ghost: "text-ink-secondary hover:bg-page hover:text-ink",
  danger: "bg-red-600 text-white hover:bg-red-700 dark:hover:bg-red-500 disabled:bg-red-600/60",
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
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold transition-all duration-200 disabled:cursor-not-allowed ${VARIANTS[variant]} ${fullWidth ? "w-full" : ""} ${className}`}
      {...props}
    >
      {loading && <Spinner className="h-4 w-4" />}
      {children}
    </button>
  );
}
