import { useEffect, useState } from "react";
import Logo from "../components/Logo.jsx";
import { api } from "../services/api.js";

const STATUS_STYLES = {
  checking: "bg-slate-100 text-ink-secondary",
  online: "bg-emerald-50 text-teal",
  offline: "bg-red-50 text-red-700",
};

const STATUS_LABELS = {
  checking: "Checking server…",
  online: "Server online",
  offline: "Server unreachable",
};

export default function HomePage() {
  const [status, setStatus] = useState("checking");

  useEffect(() => {
    let active = true;
    api
      .get("/health")
      .then(() => active && setStatus("online"))
      .catch(() => active && setStatus("offline"));
    return () => {
      active = false;
    };
  }, []);

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-3xl flex-col px-4 py-6 sm:px-6 lg:py-10">
      <header className="flex items-center justify-between gap-4">
        <Logo />
        <span
          role="status"
          className={`rounded-full px-3 py-1 text-xs font-medium ${STATUS_STYLES[status]}`}
        >
          {STATUS_LABELS[status]}
        </span>
      </header>

      <section className="flex flex-1 flex-col justify-center py-12">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
          Local services, on your terms.
        </h1>
        <p className="mt-3 max-w-prose text-base text-ink-secondary">
          Describe your problem, receive offers from verified nearby providers, and choose the one
          that suits you.
        </p>
        <p className="mt-8 text-sm text-ink-muted">Application setup in progress.</p>
      </section>
    </main>
  );
}
