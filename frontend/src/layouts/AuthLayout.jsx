import { Link, Outlet, useLocation } from "react-router";
import { BadgeCheck, LockKeyhole, MapPinned, Timer, Wrench, Zap, Snowflake, Droplets, Paintbrush } from "lucide-react";
import Logo from "../components/Logo.jsx";
import HomeServicesIllustration from "../components/illustrations/HomeServicesIllustration.jsx";

const POINTS = [
  { icon: BadgeCheck, title: "Verified providers only", text: "Every business is checked with CNIC and shop documents." },
  { icon: Timer, title: "Offers in minutes", text: "Describe the problem once. Nearby providers send offers you can compare." },
  { icon: MapPinned, title: "Track every step", text: "See when the worker is on the way, approve any price change, pay when done." },
];

const SERVICES = [
  { icon: Droplets, label: "Plumbing" },
  { icon: Zap, label: "Electrical" },
  { icon: Snowflake, label: "AC repair" },
  { icon: Paintbrush, label: "Painting" },
  { icon: Wrench, label: "Repairs" },
];

// Split screen: form on the left, brand panel on the right (desktop). Phones get a compact brand header.
export default function AuthLayout() {
  const onRegister = useLocation().pathname.startsWith("/register");
  return (
    <div className="theme-customer flex min-h-dvh bg-page">
      <div className="flex min-w-0 flex-1 flex-col">
        {/* phone / tablet brand header */}
        <div className="bg-hero relative overflow-hidden px-5 pt-6 pb-16 text-white lg:hidden">
          <div className="bg-grid pointer-events-none absolute inset-0" />
          <div className="relative mx-auto max-w-md">
            <Link to="/" aria-label="ProntoGo home">
              <Logo light />
            </Link>
            <p className="mt-6 text-2xl leading-tight font-bold">Home services you can trust, at your door.</p>
            <ul className="mt-4 flex flex-wrap gap-2">
              {SERVICES.slice(0, 4).map(({ icon: Icon, label }) => (
                <li key={label} className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-medium ring-1 ring-white/15">
                  <Icon aria-hidden="true" className="h-3.5 w-3.5 text-mint" /> {label}
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* desktop top bar */}
        <div className="hidden items-center justify-between px-10 pt-8 lg:flex xl:px-14">
          <Link to="/" aria-label="ProntoGo home">
            <Logo />
          </Link>
          <p className="text-sm text-ink-muted">
            {onRegister ? "Already have an account?" : "New to ProntoGo?"}{" "}
            <Link to={onRegister ? "/login" : "/register"} className="font-semibold text-brand-600 hover:underline">
              {onRegister ? "Log in" : "Create an account"}
            </Link>
          </p>
        </div>

        <main className="relative -mt-10 flex flex-1 justify-center px-4 pb-8 lg:mt-0 lg:items-center lg:px-10 lg:py-10">
          <div className="w-full max-w-[440px] rounded-2xl bg-white p-6 shadow-lift ring-1 ring-line/70 sm:p-8 lg:shadow-card">
            <Outlet />
          </div>
        </main>

        <footer className="flex flex-col items-center gap-2 px-6 pb-6 text-xs text-ink-muted sm:flex-row sm:justify-between lg:px-10 xl:px-14">
          <span>© {new Date().getFullYear()} ProntoGo · Local services, just a tap away.</span>
          <span className="inline-flex items-center gap-1.5">
            <LockKeyhole aria-hidden="true" className="h-3.5 w-3.5" /> Your password is stored securely.
          </span>
        </footer>
      </div>

      {/* desktop brand panel */}
      <aside className="bg-hero relative hidden w-[46%] max-w-[720px] overflow-hidden text-white lg:flex lg:flex-col lg:justify-between">
        <div className="bg-grid pointer-events-none absolute inset-0" />
        <div className="relative px-12 pt-14 xl:px-16">
          <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold tracking-wide text-mint uppercase ring-1 ring-white/15">
            Request · Compare · Relax
          </p>
          <h2 className="mt-5 max-w-md text-4xl leading-[1.1] font-extrabold xl:text-5xl">
            Home services you can trust, <span className="text-mint">at your door.</span>
          </h2>
        </div>
        <HomeServicesIllustration className="relative mx-auto -my-2 w-full max-w-[520px] px-8" />
        <ul className="relative grid gap-5 px-12 pb-14 xl:px-16">
          {POINTS.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex gap-4">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white/10 ring-1 ring-white/15">
                <Icon aria-hidden="true" className="h-5 w-5 text-mint" />
              </span>
              <span>
                <span className="block font-semibold">{title}</span>
                <span className="block text-sm text-slate-300">{text}</span>
              </span>
            </li>
          ))}
        </ul>
      </aside>
    </div>
  );
}
