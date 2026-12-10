import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router";
import { ArrowRight, BadgeCheck, BellRing, ClipboardPenLine, HandCoins, MapPinned, Mic, ShieldCheck, Store, Timer, Users } from "lucide-react";
import Logo from "../components/Logo.jsx";
import FullPageLoader from "../components/FullPageLoader.jsx";
import CategoryIcon from "../components/CategoryIcon.jsx";
import PhotoCollage from "../components/illustrations/PhotoCollage.jsx";
import { FEATURED, photoFor } from "../utils/servicePhotos.js";
import { useAuth } from "../context/AuthContext.jsx";
import { fetchCategories } from "../services/auth.service.js";
import { homeForRole } from "../utils/roles.js";

const STEPS = [
  { icon: ClipboardPenLine, title: "Describe the problem", text: "Type it, or just speak in Urdu or English. Add photos if you like." },
  { icon: Timer, title: "Get offers in minutes", text: "Verified providers nearby send their price, arrival time and worker." },
  { icon: HandCoins, title: "Choose and relax", text: "Pick the offer you like, track the worker, approve any price change, pay when done." },
];

const FEATURES = [
  { icon: BadgeCheck, title: "Verified businesses", text: "Providers are checked with CNIC and shop documents before they get requests." },
  { icon: ShieldCheck, title: "No surprise prices", text: "Any new price after inspection needs your approval before work starts." },
  { icon: MapPinned, title: "Live job tracking", text: "On the way, arrived, working, done — every step updates instantly." },
  { icon: Mic, title: "Speak your language", text: "Voice input in Urdu and English, written out for you to check." },
];

const PROVIDER_POINTS = [
  { icon: BellRing, text: "Get nearby requests the moment customers post them" },
  { icon: Users, text: "Manage your workers and send offers in a few taps" },
  { icon: Store, text: "Show your services and products in your own shop page" },
];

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

  return (
    <div className="theme-customer min-h-dvh bg-white">
      {/* hero */}
      <section className="bg-hero relative overflow-hidden text-white">
        <div className="bg-grid pointer-events-none absolute inset-0" />
        <header className="relative mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-5 sm:px-6">
          <Logo light tagline fullClass="h-14" />
          <nav className="flex items-center gap-1 sm:gap-2">
            <Link to="/login" className="inline-flex min-h-11 items-center rounded-xl px-3 text-sm font-semibold text-slate-200 hover:bg-white/10 hover:text-white sm:px-4">
              Log in
            </Link>
            <Link to="/register" className="inline-flex min-h-11 items-center rounded-xl bg-white px-4 text-sm font-semibold text-navy-900 shadow-sm hover:bg-brand-50">
              Sign up
            </Link>
          </nav>
        </header>

        <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 pt-8 pb-20 sm:px-6 lg:grid-cols-2 lg:pt-12 lg:pb-28">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold tracking-wide text-mint uppercase ring-1 ring-white/15">
              <BadgeCheck aria-hidden="true" className="h-3.5 w-3.5" /> Verified local professionals
            </p>
            <h1 className="mt-5 text-4xl leading-[1.08] font-extrabold sm:text-5xl lg:text-6xl">
              Home repairs, <span className="text-mint">sorted</span> in minutes.
            </h1>
            <p className="mt-5 max-w-xl text-lg text-slate-300">
              Describe the problem once. Nearby verified providers send you offers. You choose — and track the job from start to finish.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link to="/register" className="inline-flex min-h-13 items-center justify-center gap-2 rounded-xl bg-mint px-7 py-3.5 text-base font-semibold text-navy-900 shadow-lift transition-transform hover:-translate-y-0.5 hover:bg-mint-100">
                Request a service <ArrowRight aria-hidden="true" className="h-4 w-4" />
              </Link>
              <Link to="/register?as=provider" className="inline-flex min-h-13 items-center justify-center rounded-xl bg-white/10 px-7 py-3.5 text-base font-semibold text-white ring-1 ring-white/25 hover:bg-white/15">
                Register your business
              </Link>
            </div>
          </div>
          <PhotoCollage />
        </div>
      </section>

      {/* categories */}
      {categories.length > 0 && (
        <section className="relative mx-auto -mt-12 max-w-6xl px-4 sm:px-6">
          <div className="rounded-3xl bg-white p-5 shadow-lift ring-1 ring-line/70 sm:p-8">
            <div className="flex flex-wrap items-end justify-between gap-2">
              <div>
                <h2 className="text-2xl font-extrabold">What do you need help with?</h2>
                <p className="mt-1 text-ink-secondary">{categories.length} service categories, from plumbing to appliance repair.</p>
              </div>
            </div>
            <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {categories.slice(0, 12).map((c) => (
                <li key={c.id}>
                  <Link to="/register" className="group flex h-full flex-col items-center gap-3 rounded-2xl border border-line p-4 text-center transition-all hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-card">
                    <span className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-50 text-brand-600 transition-colors group-hover:bg-brand-600 group-hover:text-white">
                      <CategoryIcon name={c.icon} />
                    </span>
                    <span className="text-sm leading-tight font-semibold">{c.name}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* popular services photos */}
      {categories.some((c) => FEATURED.includes(c.name)) && (
        <section className="mx-auto max-w-6xl px-4 pt-20 sm:px-6">
          <p className="text-sm font-bold tracking-wide text-brand-600 uppercase">Popular services</p>
          <h2 className="mt-2 max-w-xl text-3xl font-extrabold sm:text-4xl">Real help for everyday problems.</h2>
          <ul className="mt-10 grid grid-cols-2 gap-4 md:grid-cols-3">
            {FEATURED.map((name) => categories.find((c) => c.name === name))
              .filter(Boolean)
              .map((c) => (
                <li key={c.id}>
                  <Link to="/register" className="group relative block h-[180px] overflow-hidden rounded-3xl shadow-card md:h-[230px]">
                    <img src={photoFor(c.name)} alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-110" />
                    <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-navy-950/90 via-navy-950/30 to-transparent" />
                    <span className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-3 p-5 text-white">
                      <span className="flex items-center gap-3">
                        <span className="grid h-10 w-10 place-items-center rounded-xl bg-white/15 backdrop-blur">
                          <CategoryIcon name={c.icon} />
                        </span>
                        <span className="text-lg font-bold">{c.name}</span>
                      </span>
                      <ArrowRight aria-hidden="true" className="h-5 w-5 transition-transform group-hover:translate-x-1" />
                    </span>
                  </Link>
                </li>
              ))}
          </ul>
        </section>
      )}

      {/* how it works */}
      <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
        <p className="text-sm font-bold tracking-wide text-brand-600 uppercase">How it works</p>
        <h2 className="mt-2 max-w-xl text-3xl font-extrabold sm:text-4xl">Three steps. No phone calls around town.</h2>
        <ol className="mt-10 grid gap-5 md:grid-cols-3">
          {STEPS.map(({ icon: Icon, title, text }, i) => (
            <li key={title} className="relative rounded-3xl border border-line bg-page p-6">
              <span className="absolute top-6 right-6 text-5xl font-black text-slate-200">{i + 1}</span>
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-600 text-white shadow-brand">
                <Icon aria-hidden="true" className="h-6 w-6" />
              </span>
              <h3 className="mt-5 text-lg font-bold">{title}</h3>
              <p className="mt-2 text-ink-secondary">{text}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* features */}
      <section className="bg-page py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <p className="text-sm font-bold tracking-wide text-brand-600 uppercase">Why ProntoGo</p>
          <h2 className="mt-2 max-w-xl text-3xl font-extrabold sm:text-4xl">Built for trust, from the first tap to payment.</h2>
          <ul className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {FEATURES.map(({ icon: Icon, title, text }) => (
              <li key={title} className="rounded-3xl bg-white p-6 shadow-card ring-1 ring-line/70">
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-teal/10 text-teal">
                  <Icon aria-hidden="true" className="h-5 w-5" />
                </span>
                <h3 className="mt-4 font-bold">{title}</h3>
                <p className="mt-1.5 text-sm text-ink-secondary">{text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* providers */}
      <section className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
        <div className="bg-hero relative overflow-hidden rounded-[2rem] p-8 text-white sm:p-12">
          <div className="bg-grid pointer-events-none absolute inset-0" />
          <div className="relative grid items-center gap-8 lg:grid-cols-[1.2fr_1fr]">
            <div>
              <p className="text-sm font-bold tracking-wide text-mint uppercase">For service businesses</p>
              <h2 className="mt-2 text-3xl font-extrabold sm:text-4xl">Grow your business with customers who are ready to book.</h2>
              <Link to="/register?as=provider" className="mt-8 inline-flex min-h-12 items-center gap-2 rounded-xl bg-white px-6 font-semibold text-navy-900 hover:bg-brand-50">
                Register your business <ArrowRight aria-hidden="true" className="h-4 w-4" />
              </Link>
            </div>
            <ul className="space-y-3">
              {PROVIDER_POINTS.map(({ icon: Icon, text }) => (
                <li key={text} className="flex items-center gap-3 rounded-2xl bg-white/10 p-4 ring-1 ring-white/15">
                  <Icon aria-hidden="true" className="h-5 w-5 shrink-0 text-mint" />
                  <span className="text-sm font-medium">{text}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-8 text-sm text-ink-muted sm:flex-row sm:px-6">
          <Logo />
          <p>© {new Date().getFullYear()} ProntoGo · Local services marketplace</p>
        </div>
      </footer>
    </div>
  );
}
