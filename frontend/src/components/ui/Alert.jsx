import { AlertCircle, CheckCircle2, Info } from "lucide-react";

const STYLES = {
  error: { box: "border-red-200 bg-red-50 text-red-800", Icon: AlertCircle },
  success: { box: "border-sky/25 bg-sky-50 text-mint-700", Icon: CheckCircle2 },
  info: { box: "border-lilac bg-brand-50 text-lilac-ink", Icon: Info },
};

export default function Alert({ type = "info", title, children, className = "" }) {
  if (!children && !title) return null;
  const { box, Icon } = STYLES[type];
  return (
    <div role={type === "error" ? "alert" : "status"} className={`flex gap-3 rounded-2xl border px-4 py-3 text-sm ${box} ${className}`}>
      <Icon aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="min-w-0">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className={title ? "mt-0.5" : ""}>{children}</div>}
      </div>
    </div>
  );
}
