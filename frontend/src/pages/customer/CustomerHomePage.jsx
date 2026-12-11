import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import { ArrowRight, Clock3, Mic, Search, ShieldCheck, Sparkles, Store, Wallet } from "lucide-react";
import { useAuth } from "../../context/AuthContext.jsx";
import { fetchCategories } from "../../services/auth.service.js";
import { listRequests } from "../../services/request.service.js";
import { getErrorMessage } from "../../services/api.js";
import CategoryIcon from "../../components/CategoryIcon.jsx";
import RequestStatusBadge from "../../components/RequestStatusBadge.jsx";
import Alert from "../../components/ui/Alert.jsx";
import Button from "../../components/ui/Button.jsx";
import Spinner from "../../components/ui/Spinner.jsx";
import { FEATURED, HERO_PHOTOS, photoFor } from "../../utils/servicePhotos.js";
import { peek } from "../../utils/cache.js";

// Layout follows the customer prototype dashboard, using only real data (categories and the customer's own requests).
const TONES = ["bg-tone-mint", "bg-tone-blue", "bg-tone-peach", "bg-tone-yellow", "bg-tone-lavender"];
const OPEN = ["SUBMITTED", "SEARCHING", "NO_RESPONSE", "ACCEPTED"];

const STEPS = [
  { title: "Tell us what you need", text: "Type or speak your problem, add photos if you like." },
  { title: "Compare offers", text: "Verified providers nearby send prices. You pick one." },
  { title: "Get it taken care of", text: "Track the worker and approve any price change." },
];

function SectionHeading({ title, to, linkText }) {
  return (
    <div className="mt-7 mb-4 flex items-center justify-between gap-3">
      <h2 className="text-lg font-bold">{title}</h2>
      {to && (
        <Link to={to} className="inline-flex items-center gap-1 text-xs font-semibold text-brand-600 hover:underline">
          {linkText} <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
        </Link>
      )}
    </div>
  );
}

function ActiveRequest({ requests }) {
  if (requests.status === "loading") {
    return (
      <div className="py-8 text-center text-brand-600">
        <Spinner label="Loading your requests…" />
      </div>
    );
  }
  if (requests.status === "error") return <p className="py-4 text-sm text-ink-muted">Could not load your requests.</p>;

  const active = requests.items.find((r) => OPEN.includes(r.status));
  if (!active) {
    return (
      <div className="py-5 text-center">
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-xl bg-tone-blue text-brand-600">
          <Clock3 aria-hidden="true" className="h-6 w-6" />
        </span>
        <p className="mt-3 text-sm font-semibold">No active request</p>
        <p className="mt-1 text-xs text-ink-muted">When you send a request, you can follow it here.</p>
        <Link
          to="/app/request/new"
          className="mt-4 inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-lg border border-line text-xs font-semibold hover:bg-page"
        >
          Start a request <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
        </Link>
      </div>
    );
  }

  return (
    <>
      <div className="flex items-center gap-3 py-4">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-tone-blue text-brand-600">
          <CategoryIcon name={active.category.icon} />
        </span>
        <div className="min-w-0">
          <p className="truncate text-sm font-bold">{active.service?.name ?? active.category.name}</p>
          <p dir="auto" className="text-left truncate text-xs text-ink-muted">
            {active.description}
          </p>
        </div>
      </div>
      <RequestStatusBadge status={active.status} />
      <p className="mt-4 flex items-center gap-2 border-t border-line pt-4 text-xs text-ink-muted">
        <Clock3 aria-hidden="true" className="h-3.5 w-3.5" />
        Sent {new Date(active.createdAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}
      </p>
      <Link
        to={`/app/requests/${active.id}`}
        className="mt-4 inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-lg border border-line text-xs font-semibold hover:bg-page"
      >
        Track request <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
      </Link>
    </>
  );
}

export default function CustomerHomePage() {
  const { user } = useAuth();
  const [cats, setCats] = useState(() => {
    const cached = peek("categories");
    return cached ? { status: "ready", items: cached, error: "" } : { status: "loading", items: [], error: "" };
  });
  const [requests, setRequests] = useState(() => {
    const cached = peek("requests");
    return cached ? { status: "ready", items: cached } : { status: "loading", items: [] };
  });
  const [query, setQuery] = useState("");

  const loadCategories = useCallback(async () => {
    setCats((s) => (s.status === "ready" ? s : { ...s, status: "loading", error: "" }));
    try {
      setCats({ status: "ready", items: await fetchCategories(), error: "" });
    } catch (error) {
      setCats((s) => (s.status === "ready" ? s : { status: "error", items: [], error: getErrorMessage(error) }));
    }
  }, []);

  useEffect(() => {
    loadCategories();
    listRequests()
      .then((items) => setRequests({ status: "ready", items }))
      .catch(() => setRequests((s) => (s.status === "ready" ? s : { status: "error", items: [] })));
  }, [loadCategories]);

  const featured = useMemo(
    () => (cats.status === "ready" ? FEATURED.map((n) => cats.items.find((c) => c.name === n)).filter((c) => c && photoFor(c.name)) : []),
    [cats],
  );
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return cats.items;
    return cats.items.filter((c) => `${c.name} ${c.description ?? ""}`.toLowerCase().includes(q));
  }, [cats.items, query]);

  return (
    <>
      <p className="mb-1.5 text-xs text-ink-muted">A little less hassle. A lot more help.</p>
      <h1 className="text-[27px] leading-tight font-bold">Hello, {user.fullName.split(" ")[0]} 👋</h1>
      <p className="mt-1.5 mb-6 text-sm text-ink-muted">What service do you need today? Let’s get it sorted.</p>

      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          document.getElementById("services")?.scrollIntoView({ behavior: "smooth" });
        }}
        className="flex items-center gap-3 rounded-lg border border-line bg-white py-1.5 pr-2 pl-4 shadow-card"
      >
        <Search aria-hidden="true" className="h-5 w-5 shrink-0 text-ink-muted" />
        <input
          type="search"
          aria-label="Search for a service"
          placeholder="Search for a service…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="min-w-0 flex-1 border-0 bg-transparent py-2 text-sm outline-none placeholder:text-ink-muted"
        />
        <button
          type="submit"
          className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-lg bg-brand-600 px-4 text-sm font-semibold text-white hover:bg-brand-700 sm:px-5"
        >
          Search <ArrowRight aria-hidden="true" className="hidden h-4 w-4 sm:block" />
        </button>
      </form>

      <div className="mt-6 grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0">
          <section className="relative flex min-h-[187px] items-center gap-5 overflow-hidden rounded-lg border border-mint-100 bg-mint-50 p-6 sm:p-7">
            <div className="relative z-10 max-w-[420px]">
              <span className="inline-flex items-center gap-1.5 text-[10px] font-bold tracking-wide text-mint-700 uppercase">
                <Sparkles aria-hidden="true" className="h-3 w-3" /> Type or speak · Urdu & English
              </span>
              <h2 className="mt-2.5 pr-16 text-[22px] leading-snug font-bold sm:pr-0 sm:text-2xl">
                Not sure what’s wrong?
                <br />
                Just describe it.
              </h2>
              <p className="mt-2 mb-4 text-xs leading-relaxed text-ink-muted">
                Tell us what’s happening in your own words. Verified providers near you send offers and you choose the one you like.
              </p>
              <div className="flex flex-wrap gap-2">
                <Link
                  to="/app/request/new"
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-brand-600 px-4 text-xs font-semibold text-white hover:bg-brand-700"
                >
                  Describe my problem <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
                </Link>
                <Link
                  to="/app/request/new"
                  className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-mint-100 bg-white px-4 text-xs font-semibold hover:bg-page"
                >
                  <Mic aria-hidden="true" className="h-3.5 w-3.5 text-mint-700" /> Speak instead
                </Link>
              </div>
            </div>
            <div aria-hidden="true" className="absolute top-6 right-4 opacity-60 sm:hidden">
              <div className="grid h-16 w-16 -rotate-6 place-items-center rounded-3xl border border-mint-100 bg-white text-mint-700 shadow-[0_7px_0_var(--color-mint-100)]">
                <Mic className="h-8 w-8" />
              </div>
            </div>
            <div aria-hidden="true" className="relative ml-auto hidden h-[170px] w-[230px] shrink-0 sm:block">
              <div className="absolute inset-0 rotate-3 rounded-2xl bg-mint/30" />
              <img src={HERO_PHOTOS.handyman} alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full -rotate-2 rounded-2xl border-4 border-white object-cover shadow-lift" />
              <span className="absolute -bottom-3 -left-4 grid h-14 w-14 place-items-center rounded-2xl border border-mint-100 bg-white text-mint-700 shadow-lift motion-safe:animate-float">
                <Mic className="h-7 w-7" />
              </span>
              <Sparkles className="absolute -top-3 -right-2 h-5 w-5 text-mint-700 motion-safe:animate-float-slow" />
            </div>
          </section>

          {featured.length > 0 && !query && (
            <>
              <SectionHeading title="Popular right now" />
              <ul className="stagger -mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0 sm:pb-0">
                {featured.map((c) => (
                  <li key={c.id} className="w-[220px] shrink-0 snap-start sm:w-auto">
                    <Link
                      to={`/app/request/new?category=${c.slug}`}
                      className="group relative block h-[150px] overflow-hidden rounded-xl shadow-card sm:h-[170px]"
                    >
                      <img
                        src={photoFor(c.name)}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 group-hover:scale-110"
                      />
                      <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-navy-950/85 via-navy-950/25 to-transparent" />
                      <span className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 p-3.5 text-white">
                        <span className="min-w-0">
                          <span className="mb-1.5 inline-grid h-8 w-8 place-items-center rounded-lg bg-white/15 backdrop-blur">
                            <CategoryIcon name={c.icon} className="h-4 w-4" />
                          </span>
                          <span className="block truncate text-sm font-semibold">{c.name}</span>
                        </span>
                        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-mint text-navy-900 transition-transform group-hover:translate-x-0.5">
                          <ArrowRight aria-hidden="true" className="h-4 w-4" />
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}

          <div id="services" className="scroll-mt-24">
            <SectionHeading title="Explore services" />
          </div>
          {cats.status === "loading" && (
            <div className="py-10 text-center text-brand-600">
              <Spinner label="Loading categories…" />
            </div>
          )}
          {cats.status === "error" && (
            <div className="space-y-3">
              <Alert type="error">{cats.error}</Alert>
              <Button variant="secondary" onClick={loadCategories}>
                Try again
              </Button>
            </div>
          )}
          {cats.status === "ready" && shown.length === 0 && (
            <p className="rounded-lg border border-dashed border-line py-10 text-center text-sm text-ink-muted">
              {query ? `No service matches “${query}”.` : "No service categories are available yet."}
            </p>
          )}
          {cats.status === "ready" && shown.length > 0 && (
            <ul className="stagger grid grid-cols-3 gap-2.5 sm:gap-3 lg:grid-cols-5">
              {shown.map((c, i) => (
                <li key={c.id}>
                  <Link
                    to={`/app/request/new?category=${c.slug}`}
                    className="flex h-[112px] flex-col items-center justify-center gap-2.5 rounded-lg sm:h-[126px] sm:gap-3 border border-line bg-white px-2 text-center shadow-card lift hover:border-mint-100"
                  >
                    <span className={`grid h-[45px] w-[45px] place-items-center rounded-xl text-brand-600 ${TONES[i % TONES.length]}`}>
                      <CategoryIcon name={c.icon} />
                    </span>
                    <span className="line-clamp-2 text-[11px] leading-tight font-semibold sm:text-xs">{c.name}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}

          <SectionHeading title="Shops near you" to="/app/shops" linkText="Browse shops" />
          <Link
            to="/app/shops"
            className="flex min-h-14 items-center justify-between gap-3 rounded-lg border border-line bg-white px-4 py-3 shadow-card hover:bg-page"
          >
            <span className="flex min-w-0 items-center gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-tone-peach text-brand-600">
                <Store aria-hidden="true" className="h-5 w-5" />
              </span>
              <span className="min-w-0">
                <span className="block text-sm font-semibold">Find local shops</span>
                <span className="block truncate text-xs text-ink-muted">See their services and prices, save your favourites</span>
              </span>
            </span>
            <ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0 text-ink-muted" />
          </Link>
        </div>

        <aside className="grid min-w-0 grid-cols-1 content-start gap-6 md:grid-cols-2 xl:grid-cols-1">
          <section className="rounded-lg border border-line bg-white p-5">
            <div className="flex items-center justify-between">
              <h2 className="text-[15px] font-bold">Your active request</h2>
              <Link to="/app/requests" className="text-[11px] font-semibold text-brand-600 hover:underline">
                All requests
              </Link>
            </div>
            <ActiveRequest requests={requests} />
          </section>

          <div>
            <section className="px-0.5">
              <h2 className="mb-5 text-[15px] font-bold">Good help, in 3 simple steps</h2>
              {STEPS.map((s, i) => (
                <div key={s.title} className="my-4 flex gap-3">
                  <span className="grid h-[26px] w-[26px] shrink-0 place-items-center rounded-full border border-line bg-white text-[11px] font-semibold">{i + 1}</span>
                  <div>
                    <h3 className="text-xs font-bold">{s.title}</h3>
                    <p className="mt-1 text-[11px] text-ink-muted">{s.text}</p>
                  </div>
                </div>
              ))}
            </section>
            <div className="mt-2 flex gap-2.5 rounded-lg bg-tone-mint p-4 text-xs leading-relaxed text-mint-700">
              <ShieldCheck aria-hidden="true" className="h-5 w-5 shrink-0" />
              <span>
                Your home. Your peace of mind.
                <br />
                <strong>You approve the work and the cost.</strong>
              </span>
            </div>
          </div>
        </aside>
      </div>

      <footer className="mt-8 flex flex-col gap-3 border-t border-line pt-4 text-[11px] text-ink-muted sm:flex-row sm:items-center sm:justify-between">
        <span>ProntoGo · Local services, just a tap away.</span>
        <div className="flex gap-5">
          <span className="flex items-center gap-1.5">
            <ShieldCheck aria-hidden="true" className="h-3 w-3" /> Verified providers
          </span>
          <span className="flex items-center gap-1.5">
            <Wallet aria-hidden="true" className="h-3 w-3" /> Pay in cash after the work
          </span>
        </div>
      </footer>
    </>
  );
}
