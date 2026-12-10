import { Link } from "react-router";
import { ArrowLeft } from "lucide-react";

// One header for every page: optional back link, eyebrow, icon, title + badge, subtitle and actions on the right.
export default function PageHeader({ back, eyebrow, icon: Icon, title, badge, subtitle, actions, className = "" }) {
  return (
    <header className={`animate-page-in mb-6 ${className}`}>
      {back && (
        <Link
          to={back.to}
          className="mb-4 inline-flex min-h-9 items-center gap-1.5 rounded-md text-sm font-medium text-ink-muted hover:text-ink"
        >
          <ArrowLeft aria-hidden="true" className="h-4 w-4" /> {back.label}
        </Link>
      )}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 items-start gap-3.5">
          {Icon && (
            <span className="relative mt-0.5 grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-brand-gradient text-white shadow-lift ring-4 ring-white/70">
              <Icon aria-hidden="true" className="h-6 w-6" />
              <span aria-hidden="true" className="absolute -top-1 -right-1 h-3 w-3 rounded-full border-2 border-white bg-mint" />
            </span>
          )}
          <div className="min-w-0">
            {eyebrow && <p className="mb-1.5 text-[10px] font-semibold tracking-[0.17em] text-ink-muted uppercase">{eyebrow}</p>}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
              <h1 className="text-2xl font-bold tracking-tight break-words sm:text-[30px]">{title}</h1>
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
