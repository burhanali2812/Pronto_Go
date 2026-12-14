import { useEffect, useRef, useState } from "react";
import { Link, Navigate } from "react-router";
import { ArrowUpRight, BadgeCheck, BellRing, ClipboardPenLine, HandCoins, MapPinned, Mic, ShieldCheck, Store, Timer, Users } from "lucide-react";
import Logo from "../components/Logo.jsx";
import ThemeToggle from "../components/ThemeToggle.jsx";
import FullPageLoader from "../components/FullPageLoader.jsx";
import CategoryIcon from "../components/CategoryIcon.jsx";
import { FEATURED, HERO_PHOTOS, photoFor } from "../utils/servicePhotos.js";
import { useAuth } from "../context/AuthContext.jsx";
import { fetchCategories } from "../services/auth.service.js";
import { homeForRole } from "../utils/roles.js";

const NAV = [
  { href: "#services", label: "Services" },
  { href: "#how", label: "How it works" },
  { href: "#why", label: "Why ProntoGo" },
  { href: "#business", label: "For businesses" },
];

const STEPS = [
  { icon: ClipboardPenLine, title: "Describe the problem", text: "Type it, or just speak in Urdu or English. Add photos if you like." },
  { icon: Timer, title: "Get offers in minutes", text: "Verified providers nearby send their price, arrival time and worker." },
  { icon: HandCoins, title: "Choose and relax", text: "Pick the offer you like, track the worker, approve any price change, pay when done." },
];

const FEATURES = [
  { icon: BadgeCheck, title: "Verified businesses", text: "Providers are checked with CNIC and shop documents before they get requests.", tile: "bg-brand-600 text-white" },
  { icon: ShieldCheck, title: "No surprise prices", text: "Any new price after inspection needs your approval before work starts.", tile: "bg-sky text-white" },
  { icon: MapPinned, title: "Live job tracking", text: "On the way, arrived, working, done — every step updates instantly.", tile: "bg-peach text-peach-ink" },
  { icon: Mic, title: "Speak your language", text: "Voice input in Urdu and English, written out for you to check.", tile: "bg-lilac text-lilac-ink" },
];

const PROVIDER_POINTS = [
  { icon: BellRing, text: "Get nearby requests the moment customers post them" },
  { icon: Users, text: "Manage your workers and send offers in a few taps" },
  { icon: Store, text: "Show your services and products in your own shop page" },
];

const HERO_CHIPS = [
  { icon: BadgeCheck, text: "CNIC-verified providers" },
  { icon: Timer, text: "Offers in minutes" },
  { icon: Mic, text: "Urdu & English voice" },
];

const TONES = ["bg-tone-blue", "bg-tone-lavender", "bg-tone-peach", "bg-tone-yellow", "bg-tone-mint", "bg-lilac"];

// Fades its content up the first time it scrolls into view.
function Reveal({ as: Tag = "div", delay = 0, className = "", children, ...rest }) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!("IntersectionObserver" in window)) return el.classList.add("in");
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          el.classList.add("in");
          io.disconnect();
        }
      },
      { rootMargin: "0px 0px -8% 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <Tag ref={ref} className={`reveal ${className}`} style={delay ? { transitionDelay: `${delay}ms` } : undefined} {...rest}>
      {children}
    </Tag>
  );
}

function Eyebrow({ children, light }) {
  return (
    <p className={`inline-flex items-center gap-2 text-xs font-bold tracking-[0.14em] uppercase ${light ? "text-white/80" : "text-ink-secondary"}`}>
      <span aria-hidden="true" className={`h-2 w-2 rounded-full ${light ? "bg-lime" : "bg-sky"}`} />
      {children}
    </p>
  );
}

export default function HomePage() {
  const { status, user } = useAuth();
  const [categories, setCategories] = useState([]);

  useEffect(() => {
    fetchCategories()
      .then(setCategories)
      .catch(() => setCategories([]));
  }, []);

  if (status === "loading") return <FullPageLoader />;
  if (status === "authenticated") return <Navigate to={homeForRole(user.role)} replace />;

  const featured = FEATURED.map((name) => categories.find((c) => c.name === name)).filter(Boolean);

  return (
    <div className="min-h-dvh overflow-x-clip bg-page text-ink">
      {/* header */}
      <header className="sticky top-0 z-30 bg-page/80 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link to="/" aria-label="ProntoGo home" className="shrink-0">
            <Logo compact />
          </Link>
          <nav aria-label="Sections" className="hidden items-center gap-1 rounded-full border border-line/70 bg-surface p-1 shadow-card lg:flex">
            {NAV.map((n) => (
              <a key={n.href} href={n.href} className="rounded-full px-4 py-2 text-sm font-semibold text-ink-secondary transition-colors hover:bg-page hover:text-ink">
                {n.label}
              </a>
            ))}
          </nav>
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <ThemeToggle className="max-sm:hidden" />
            <Link to="/login" className="inline-flex min-h-11 items-center rounded-full border border-line/70 bg-surface px-3.5 text-sm whitespace-nowrap font-semibold text-ink shadow-card transition-colors hover:bg-brand-50 sm:px-5">
              Log in
            </Link>
            <Link to="/register" className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-navy-900 px-3.5 text-sm whitespace-nowrap font-semibold text-white shadow-lift transition-all hover:-translate-y-0.5 hover:bg-navy-800 sm:px-5">
              Sign up <ArrowUpRight aria-hidden="true" className="hidden h-4 w-4 sm:block" />
            </Link>
          </div>
        </div>
      </header>

      {/* hero */}
      <section className="px-3 sm:px-4">
        <div className="relative mx-auto flex min-h-[580px] max-w-7xl flex-col overflow-hidden rounded-[2rem] text-white sm:min-h-[620px] sm:rounded-[2.5rem] lg:min-h-[680px]">
          <img src={HERO_PHOTOS.electrician} alt="" fetchPriority="high" decoding="async" className="animate-hero-zoom absolute inset-0 h-full w-full object-cover" />
          <div aria-hidden="true" className="absolute inset-0 bg-linear-to-b from-[#1a2a9c]/75 via-[#3f6fe6]/45 to-navy-950/85" />
          <div aria-hidden="true" className="absolute -top-24 left-1/2 h-72 w-[42rem] -translate-x-1/2 rounded-full bg-brand-500/40 blur-3xl" />

          <div className="relative flex flex-1 flex-col items-center justify-center px-5 py-16 text-center sm:px-10">
            <p className="animate-rise inline-flex items-center gap-2 rounded-full bg-white/15 px-4 py-1.5 text-xs font-semibold tracking-wide uppercase ring-1 ring-white/25 backdrop-blur-md">
              <span aria-hidden="true" className="h-2 w-2 rounded-full bg-lime" /> Verified local professionals
            </p>
            <h1 className="animate-rise mt-6 max-w-4xl text-[42px] leading-[1.02] font-extrabold tracking-tight [animation-delay:80ms] sm:text-6xl lg:text-[84px]">
              Home repairs, sorted in minutes.
            </h1>
            <p className="animate-rise mt-5 max-w-xl text-base text-white/85 [animation-delay:160ms] sm:text-lg">
              Describe the problem once. Nearby verified providers send you offers. You choose — and track the job from start to finish.
            </p>
            <div className="animate-rise mt-9 flex w-full flex-col items-center justify-center gap-3 [animation-delay:240ms] sm:w-auto sm:flex-row">
              <Link to="/register" className="group inline-flex min-h-14 w-full items-center justify-between gap-4 rounded-full bg-white py-2 pr-2 pl-6 text-base font-bold text-navy-900 shadow-lift transition-all hover:-translate-y-0.5 sm:w-auto">
                Request a service
                <span className="grid h-10 w-10 place-items-center rounded-full bg-brand-gradient text-white transition-transform group-hover:rotate-45">
                  <ArrowUpRight aria-hidden="true" className="h-5 w-5" />
                </span>
              </Link>
              <Link to="/register?as=provider" className="inline-flex min-h-14 w-full items-center justify-center rounded-full bg-white/15 px-7 text-base font-semibold text-white ring-1 ring-white/30 backdrop-blur-md transition-colors hover:bg-white/25 sm:w-auto">
                Register your business
              </Link>
            </div>
          </div>

          <ul className="relative flex flex-wrap justify-center gap-2 px-4 pb-6 sm:gap-3 sm:pb-8">
            {HERO_CHIPS.map(({ icon: Icon, text }, i) => (
              <li key={text} className="animate-rise inline-flex items-center gap-2 rounded-full bg-white/12 px-3.5 py-2 text-xs font-semibold ring-1 ring-white/20 backdrop-blur-md sm:text-sm" style={{ animationDelay: `${320 + i * 70}ms` }}>
                <Icon aria-hidden="true" className="h-4 w-4 text-lime" /> {text}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* categories */}
      {categories.length > 0 && (
        <section id="services" className="mx-auto max-w-7xl scroll-mt-24 px-4 pt-20 sm:px-6 lg:pt-28">
          <Reveal className="grid gap-4 lg:grid-cols-2 lg:items-end">
            <div>
              <Eyebrow>Services</Eyebrow>
              <h2 className="mt-3 max-w-xl text-3xl leading-tight font-extrabold tracking-tight sm:text-5xl">What do you need help with?</h2>
            </div>
            <p className="max-w-md text-ink-secondary lg:justify-self-end">
              {categories.length} service categories, from plumbing to appliance repair. Pick one and get offers from providers near you.
            </p>
          </Reveal>
          <ul className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-6">
            {categories.slice(0, 12).map((c, i) => (
              <Reveal as="li" key={c.id} delay={(i % 6) * 50}>
                <Link to="/register" className={`group flex h-full flex-col justify-between gap-6 rounded-3xl p-4 transition-all duration-300 hover:-translate-y-1 hover:shadow-lift sm:p-5 ${TONES[i % TONES.length]}`}>
                  <span className="flex items-start justify-between">
                    <span className="grid h-11 w-11 place-items-center rounded-2xl bg-surface text-brand-600 shadow-card transition-colors group-hover:bg-navy-900 group-hover:text-white">
                      <CategoryIcon name={c.icon} />
                    </span>
                    <ArrowUpRight aria-hidden="true" className="h-4 w-4 text-ink-muted opacity-0 transition-all group-hover:translate-x-0.5 group-hover:opacity-100" />
                  </span>
                  <span className="text-sm leading-tight font-bold">{c.name}</span>
                </Link>
              </Reveal>
            ))}
          </ul>
        </section>
      )}

      {/* popular services photos */}
      {featured.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pt-20 sm:px-6 lg:pt-28">
          <Reveal>
            <Eyebrow>Popular services</Eyebrow>
            <h2 className="mt-3 max-w-xl text-3xl leading-tight font-extrabold tracking-tight sm:text-5xl">Real help for everyday problems.</h2>
          </Reveal>
          <ul className="mt-10 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4">
            {featured.map((c, i) => (
              <Reveal as="li" key={c.id} delay={i * 60} className={i === 0 || i === featured.length - 1 ? "col-span-2" : ""}>
                <Link to="/register" className={`group relative block overflow-hidden rounded-[1.75rem] shadow-card h-[190px] md:h-[250px]`}>
                  <img src={photoFor(c.name)} alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-110" />
                  <span aria-hidden="true" className="absolute inset-0 bg-linear-to-t from-navy-950/70 via-navy-950/10 to-transparent" />
                  <span className="absolute inset-x-2.5 bottom-2.5 flex items-center justify-between gap-2 rounded-full bg-surface/90 py-1.5 pr-1.5 pl-4 backdrop-blur-md sm:inset-x-3 sm:bottom-3">
                    <span className="truncate text-sm font-bold text-ink sm:text-base">{c.name}</span>
                    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-navy-900 text-white transition-transform group-hover:rotate-45 sm:h-9 sm:w-9">
                      <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
                    </span>
                  </span>
                </Link>
              </Reveal>
            ))}
          </ul>
        </section>
      )}

      {/* how it works */}
      <section id="how" className="mx-auto max-w-7xl scroll-mt-24 px-4 pt-20 sm:px-6 lg:pt-28">
        <Reveal className="text-center">
          <Eyebrow>How it works</Eyebrow>
          <h2 className="mx-auto mt-3 max-w-2xl text-3xl leading-tight font-extrabold tracking-tight sm:text-5xl">Three steps. No phone calls around town.</h2>
        </Reveal>
        <ol className="mt-12 grid gap-4 md:grid-cols-3">
          {STEPS.map(({ icon: Icon, title, text }, i) => (
            <Reveal as="li" key={title} delay={i * 100} className="group relative overflow-hidden rounded-[1.75rem] border border-line/70 bg-surface p-6 shadow-card transition-shadow hover:shadow-lift sm:p-8">
              <span aria-hidden="true" className="block text-7xl leading-none font-extralight tracking-tighter text-sky/50 sm:text-8xl">
                {String(i + 1).padStart(2, "0")}
              </span>
              <span className="absolute top-6 right-6 grid h-12 w-12 place-items-center rounded-2xl bg-brand-gradient text-white shadow-brand transition-transform group-hover:-rotate-6 sm:top-8 sm:right-8">
                <Icon aria-hidden="true" className="h-6 w-6" />
              </span>
              <h3 className="mt-8 text-xl font-bold">{title}</h3>
              <p className="mt-2 text-ink-secondary">{text}</p>
            </Reveal>
          ))}
        </ol>
      </section>

      {/* why ProntoGo */}
      <section id="why" className="mx-auto max-w-7xl scroll-mt-24 px-4 pt-20 sm:px-6 lg:pt-28">
        <div className="grid items-stretch gap-6 lg:grid-cols-[1fr_1.15fr] lg:gap-10">
          <Reveal className="relative min-h-[320px] overflow-hidden rounded-[2rem] sm:min-h-[420px]">
            <img src={HERO_PHOTOS.handyman} alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" />
            <div aria-hidden="true" className="absolute inset-0 bg-linear-to-t from-navy-950/60 to-transparent" />
            <div className="animate-float-slow absolute top-5 left-5 inline-flex items-center gap-2 rounded-full bg-surface px-4 py-2 text-sm font-bold text-ink shadow-lift">
              <span className="grid h-6 w-6 place-items-center rounded-full bg-lime text-lime-ink">
                <ShieldCheck aria-hidden="true" className="h-3.5 w-3.5" />
              </span>
              Price changes need your OK
            </div>
            <div className="absolute inset-x-5 bottom-5 rounded-2xl bg-white/15 p-4 text-white ring-1 ring-white/25 backdrop-blur-md">
              <p className="text-sm font-semibold">You stay in control — from the first offer to the final payment.</p>
            </div>
          </Reveal>
          <div className="flex flex-col justify-center">
            <Reveal>
              <Eyebrow>Why ProntoGo</Eyebrow>
              <h2 className="mt-3 max-w-xl text-3xl leading-tight font-extrabold tracking-tight sm:text-5xl">Built for trust, from the first tap to payment.</h2>
            </Reveal>
            <ul className="mt-8 grid gap-3 sm:grid-cols-2">
              {FEATURES.map(({ icon: Icon, title, text, tile }, i) => (
                <Reveal as="li" key={title} delay={i * 80} className="rounded-3xl border border-line/70 bg-surface p-5 shadow-card transition-all hover:-translate-y-0.5 hover:shadow-lift">
                  <span className={`grid h-11 w-11 place-items-center rounded-2xl ${tile}`}>
                    <Icon aria-hidden="true" className="h-5 w-5" />
                  </span>
                  <h3 className="mt-4 font-bold">{title}</h3>
                  <p className="mt-1.5 text-sm text-ink-secondary">{text}</p>
                </Reveal>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* providers */}
      <section id="business" className="mx-auto max-w-7xl scroll-mt-24 px-4 py-20 sm:px-6 lg:py-28">
        <Reveal className="bg-hero relative overflow-hidden rounded-[2rem] text-white sm:rounded-[2.5rem]">
          <div className="bg-grid pointer-events-none absolute inset-0" />
          <div aria-hidden="true" className="animate-float-slow absolute -right-16 -bottom-24 h-72 w-72 rounded-full bg-sky/40 blur-3xl" />
          <div className="relative grid items-center gap-8 p-7 sm:p-12 lg:grid-cols-[1.2fr_1fr] lg:p-16">
            <div>
              <Eyebrow light>For service businesses</Eyebrow>
              <h2 className="mt-3 text-3xl leading-tight font-extrabold tracking-tight sm:text-5xl">Grow your business with customers who are ready to book.</h2>
              <Link to="/register?as=provider" className="group mt-8 inline-flex min-h-14 items-center gap-4 rounded-full bg-white py-2 pr-2 pl-6 font-bold text-navy-900 shadow-lift transition-all hover:-translate-y-0.5">
                Register your business
                <span className="grid h-10 w-10 place-items-center rounded-full bg-brand-gradient text-white transition-transform group-hover:rotate-45">
                  <ArrowUpRight aria-hidden="true" className="h-5 w-5" />
                </span>
              </Link>
            </div>
            <ul className="space-y-3">
              {PROVIDER_POINTS.map(({ icon: Icon, text }) => (
                <li key={text} className="flex items-center gap-4 rounded-2xl bg-white/10 p-4 ring-1 ring-white/15 backdrop-blur-sm transition-colors hover:bg-white/15">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/15">
                    <Icon aria-hidden="true" className="h-5 w-5 text-lime" />
                  </span>
                  <span className="text-sm font-medium sm:text-base">{text}</span>
                </li>
              ))}
            </ul>
          </div>
        </Reveal>
      </section>

      <footer className="border-t border-line/70 bg-surface">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-5 px-4 py-8 text-sm text-ink-muted sm:px-6 md:flex-row">
          <Logo />
          <nav aria-label="Footer" className="flex flex-wrap justify-center gap-x-5 gap-y-2 font-semibold text-ink-secondary">
            {NAV.map((n) => (
              <a key={n.href} href={n.href} className="hover:text-brand-600">
                {n.label}
              </a>
            ))}
          </nav>
          <p>© {new Date().getFullYear()} ProntoGo</p>
        </div>
      </footer>

    </div>
  );
}
