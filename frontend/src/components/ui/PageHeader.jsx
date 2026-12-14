import { Link } from "react-router";
import { ArrowLeft } from "lucide-react";

// One header for every page: optional back link, eyebrow, icon, title + badge, subtitle and actions on the right.
export default function PageHeader({ back, eyebrow, icon: Icon, title, badge, subtitle, actions, className = "" }) {
  return (
    <header className={`animate-page-in mb-6 ${className}`}>
      {back && (
        <Link
          to={back.to}
          className="mb-4 inline-flex min-h-9 items-center gap-1.5 rounded-full border border-line/70 bg-surface px-3.5 text-sm font-semibold text-ink-secondary shadow-card transition-colors hover:text-ink"
        >
          <ArrowLeft aria-hidden="true" className="h-4 w-4" /> {back.label}
        </Link>
      )}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3.5">
          {Icon && (
            <span className="relative mt-0.5 grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-brand-gradient text-white shadow-brand">
              <Icon aria-hidden="true" className="h-6 w-6" />
              <span aria-hidden="true" className="absolute -top-1 -right-1 h-3.5 w-3.5 rounded-full border-2 border-surface bg-lime" />
            </span>
          )}
          <div className="min-w-0">
            {eyebrow && (
              <p className="mb-1.5 inline-flex items-center gap-1.5 text-[10.5px] font-bold tracking-[0.16em] text-ink-muted uppercase">
                <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-brand-600" /> {eyebrow}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
              <h1 className="text-[26px] leading-tight font-extrabold tracking-tight break-words sm:text-[32px]">{title}</h1>
              {badge}
            </div>
            {subtitle && <p className="mt-1 text-sm text-ink-muted">{subtitle}</p>}
          </div>
        </div>
        {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </header>
  );
}
