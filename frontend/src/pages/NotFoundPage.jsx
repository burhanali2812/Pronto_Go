import { Link } from "react-router";
import { ArrowLeft, Compass } from "lucide-react";
import Logo from "../components/Logo.jsx";

export default function NotFoundPage() {
  return (
    <main className="theme-customer flex min-h-dvh flex-col bg-page px-4">
      <header className="mx-auto w-full max-w-5xl py-5">
        <Logo />
      </header>
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center pb-24 text-center">
        <span className="grid h-16 w-16 place-items-center rounded-2xl bg-mint-50 text-mint-700">
          <Compass aria-hidden="true" className="h-8 w-8" />
        </span>
        <p className="mt-6 text-xs font-semibold tracking-[0.17em] text-ink-muted uppercase">Error 404</p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight">Page not found</h1>
        <p className="mt-2 text-ink-secondary">The page you are looking for does not exist or may have moved.</p>
        <Link to="/" className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-full bg-brand-600 px-5 shadow-brand transition-all hover:-translate-y-px text-sm font-semibold text-white hover:bg-brand-700 dark:hover:bg-brand-500">
          <ArrowLeft aria-hidden="true" className="h-4 w-4" /> Back to home
        </Link>
      </div>
    </main>
  );
}
