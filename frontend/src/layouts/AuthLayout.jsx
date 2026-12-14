import { Link, Outlet, useLocation } from "react-router";
import { BadgeCheck, LockKeyhole, MapPinned, Timer, Wrench, Zap, Snowflake, Droplets, Paintbrush } from "lucide-react";
import Logo from "../components/Logo.jsx";
import PhotoCollage from "../components/illustrations/PhotoCollage.jsx";
import ThemeToggle from "../components/ThemeToggle.jsx";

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
    <div className="theme-customer flex min-h-dvh bg-page lg:h-dvh lg:overflow-hidden">
      <div className="flex min-w-0 flex-1 flex-col">
        {/* phone / tablet brand header */}
        <div className="bg-hero relative mx-3 mt-3 overflow-hidden rounded-[2rem] px-5 pt-6 pb-16 text-white lg:hidden">
          <div className="bg-grid pointer-events-none absolute inset-0" />
          <div className="relative mx-auto max-w-md">
            <div className="flex items-center justify-between gap-3">
              <Link to="/" aria-label="ProntoGo home">
                <Logo light />
              </Link>
              <ThemeToggle onDark />
            </div>
            <p className="mt-6 text-[26px] leading-tight font-extrabold tracking-tight">Home services you can trust, at your door.</p>
            <ul className="mt-4 flex flex-wrap gap-2">
              {SERVICES.slice(0, 4).map(({ icon: Icon, label }) => (
                <li key={label} className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-3 py-1.5 text-xs font-semibold ring-1 ring-white/20 backdrop-blur-md">
                  <Icon aria-hidden="true" className="h-3.5 w-3.5 text-lime" /> {label}
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* desktop top bar */}
        <div className="hidden shrink-0 items-center justify-between px-10 pt-6 lg:flex xl:px-14 short:pt-4">
          <Link to="/" aria-label="ProntoGo home">
            <Logo tagline />
          </Link>
          <div className="flex items-center gap-3">
            <ThemeToggle />
            <p className="text-sm text-ink-muted">
              {onRegister ? "Already have an account?" : "New to ProntoGo?"}{" "}
              <Link to={onRegister ? "/login" : "/register"} className="ml-1 inline-flex min-h-10 items-center rounded-full border border-line/70 bg-surface px-4 font-semibold text-ink shadow-card transition-colors hover:bg-brand-50 hover:text-brand-700">
                {onRegister ? "Log in" : "Create an account"}
              </Link>
            </p>
          </div>
        </div>

        <main className="relative -mt-10 flex flex-1 justify-center px-4 pb-8 lg:mt-0 lg:min-h-0 lg:overflow-y-auto lg:px-10 lg:py-4 short:py-2">
          <div className="animate-rise w-full max-w-[440px] rounded-3xl bg-surface p-6 shadow-lift ring-1 ring-line/70 sm:p-8 lg:my-auto lg:px-8 lg:py-7 short:py-5">
            <Outlet />
          </div>
        </main>

        <footer className="flex shrink-0 flex-col short:hidden items-center gap-2 px-6 pb-6 text-xs text-ink-muted sm:flex-row sm:justify-between lg:px-10 xl:px-14">
          <span>© {new Date().getFullYear()} ProntoGo · Local services, just a tap away.</span>
          <span className="inline-flex items-center gap-1.5">
            <LockKeyhole aria-hidden="true" className="h-3.5 w-3.5" /> Your password is stored securely.
          </span>
        </footer>
      </div>

      {/* desktop brand panel */}
      <aside className="bg-hero relative my-3 mr-3 hidden w-[46%] max-w-[720px] overflow-hidden rounded-[2rem] text-white shadow-lift lg:flex lg:flex-col">
        <div className="bg-grid pointer-events-none absolute inset-0" />
        <div aria-hidden="true" className="pointer-events-none absolute -right-20 -bottom-24 h-80 w-80 rounded-full bg-sky/35 blur-3xl motion-safe:animate-float-slow" />
        <div className="relative shrink-0 px-12 pt-10 xl:px-16 short:pt-7">
          <p className="inline-flex items-center gap-2 rounded-full bg-white/12 px-3.5 py-1.5 text-xs font-semibold tracking-wide text-white uppercase ring-1 ring-white/20">
            <span aria-hidden="true" className="h-2 w-2 rounded-full bg-lime" /> Request · Compare · Relax
          </p>
          <h2 className="mt-5 max-w-md text-4xl leading-[1.05] font-extrabold tracking-tight xl:text-5xl">
            Home services you can trust, <span className="bg-linear-to-r from-[#9ec2ff] to-[#cec7ff] bg-clip-text text-transparent">at your door.</span>
          </h2>
        </div>
        {/* collage shrinks with the screen height so the page never scrolls */}
        <div className="relative flex min-h-0 flex-1 items-center justify-center px-12 py-5 [@media(max-height:640px)]:hidden">
          <div className="aspect-[5/4] h-full max-h-[400px] max-w-full">
            <PhotoCollage />
          </div>
        </div>
        <ul className="relative grid shrink-0 gap-4 px-12 pb-10 xl:px-16 short:gap-3 short:pb-7">
          {POINTS.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex gap-4">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white/12 ring-1 ring-white/20">
                <Icon aria-hidden="true" className="h-5 w-5 text-lime" />
              </span>
              <span>
                <span className="block font-semibold">{title}</span>
                <span className="block text-sm text-white/70">{text}</span>
              </span>
            </li>
          ))}
        </ul>
      </aside>
    </div>
  );
}
