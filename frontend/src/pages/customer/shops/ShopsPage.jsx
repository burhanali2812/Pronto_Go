import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { ChevronRight, Heart, History, LocateFixed, MapPin, Package, Search, Store } from "lucide-react";
import { listFavoriteShops, listRecentShops, searchShops } from "../../../services/shop.service.js";
import { fetchCategories } from "../../../services/auth.service.js";
import { fetchAddresses } from "../../../services/request.service.js";
import { getErrorMessage } from "../../../services/api.js";
import CategoryIcon from "../../../components/CategoryIcon.jsx";
import FavoriteButton from "../../../components/FavoriteButton.jsx";
import Alert from "../../../components/ui/Alert.jsx";
import Spinner from "../../../components/ui/Spinner.jsx";
import PageHeader from "../../../components/ui/PageHeader.jsx";
import EmptyState from "../../../components/ui/EmptyState.jsx";
import { coverFor } from "../../../utils/servicePhotos.js";
import Segmented from "../../../components/ui/Segmented.jsx";
import { ListSkeleton } from "../../../components/ui/PageSkeleton.jsx";

const TONES = ["bg-tone-mint", "bg-tone-blue", "bg-tone-peach", "bg-tone-yellow", "bg-tone-lavender"];

const PLACE_KEY = "pg_shop_place";
const RADIUS = [5, 10, 20];

// Photo banner for a shop card: a stock photo for its main service, or a patterned gradient.
function ShopCover({ shop }) {
  const photo = coverFor(shop.categories);
  return (
    <span aria-hidden="true" className="relative block h-28 overflow-hidden bg-hero">
      {photo ? (
        <img src={photo} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
      ) : (
        <span className="bg-dots-light absolute inset-0" />
      )}
      <span className="absolute inset-0 bg-gradient-to-t from-black/35 to-transparent" />
    </span>
  );
}

function ShopCard({ shop, onFavorite, index }) {
  return (
    <li className="relative">
      <Link to={`/app/shops/${shop.id}`} className="group flex h-full flex-col overflow-hidden rounded-3xl border border-line/70 bg-surface shadow-card lift hover:border-brand-200">
        <ShopCover shop={shop} />
        <span className="flex flex-1 flex-col p-4 sm:p-5">
        <span className="flex items-start gap-3">
          <span className={`relative -mt-11 grid h-14 w-14 shrink-0 place-items-center rounded-2xl text-brand-600 shadow-card ring-4 ring-surface ${TONES[index % TONES.length]}`}>
            <CategoryIcon name={shop.categories[0]?.icon} />
          </span>
          <span className="min-w-0">
            <span className="block truncate font-semibold">{shop.name}</span>
            <span className="block truncate text-xs text-ink-muted">{shop.categories.map((c) => c.name).join(" · ")}</span>
          </span>
        </span>
        {shop.about && (
          <span dir="auto" className="mt-3 line-clamp-2 block text-left text-sm text-ink-secondary">
            {shop.about}
          </span>
        )}
        <span className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-line pt-3 text-xs text-ink-secondary [&:not(:first-child)]:mt-4">
          {shop.distanceKm != null && (
            <span className="inline-flex items-center gap-1">
              <MapPin aria-hidden="true" className="h-3.5 w-3.5" /> {shop.distanceKm} km{shop.city ? ` · ${shop.city}` : ""}
            </span>
          )}
          {shop.distanceKm == null && shop.city && <span>{shop.city}</span>}
          <span className="inline-flex items-center gap-1">
            <Package aria-hidden="true" className="h-3.5 w-3.5" /> {shop.itemCount} {shop.itemCount === 1 ? "item" : "items"}
          </span>
          {shop.isOpen && (
            <span className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-sky-50 px-2 py-1 text-[11px] leading-none font-semibold text-teal before:h-[5px] before:w-[5px] before:rounded-full before:bg-current">
              Taking requests
            </span>
          )}
        </span>
        </span>
      </Link>
      <span className="absolute top-3 right-3">
        <FavoriteButton shopId={shop.id} favorite={shop.favorite} onChange={(f) => onFavorite(shop.id, f)} />
      </span>
    </li>
  );
}

function readPlace() {
  try {
    return JSON.parse(sessionStorage.getItem(PLACE_KEY));
  } catch {
    return null;
  }
}

// Quick access to the last few shops this customer opened (saved on the server, so it follows them across devices).
function RecentShops({ shops }) {
  if (!shops?.length) return null;
  return (
    <section aria-labelledby="recent-shops" className="mb-5">
      <h2 id="recent-shops" className="mb-2.5 flex items-center gap-2 text-sm font-bold">
        <History aria-hidden="true" className="h-4 w-4 text-brand-600" /> Recently visited
      </h2>
      <ul className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-4">
        {shops.map((s, i) => (
          <li key={s.id} className="w-60 shrink-0 snap-start sm:w-auto">
            <Link
              to={`/app/shops/${s.id}`}
              className="flex min-h-16 items-center gap-3 rounded-2xl border border-line/70 bg-surface p-3 shadow-card transition-colors hover:border-brand-200"
            >
              <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl text-brand-600 ${TONES[i % TONES.length]}`}>
                <CategoryIcon name={s.categories[0]?.icon} className="h-5 w-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{s.name}</span>
                <span className="block truncate text-xs text-ink-muted">{[s.categories[0]?.name, s.city].filter(Boolean).join(" · ")}</span>
              </span>
              <ChevronRight aria-hidden="true" className="h-4 w-4 shrink-0 text-ink-muted" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function ShopsPage() {
  const [tab, setTab] = useState("nearby");
  const [place, setPlace] = useState(readPlace); // { label, latitude, longitude }
  const [addresses, setAddresses] = useState([]);
  const [categories, setCategories] = useState([]);
  const [categoryId, setCategoryId] = useState("");
  const [radiusKm, setRadiusKm] = useState(10);
  const [query, setQuery] = useState("");
  const [q, setQ] = useState("");
  const [shops, setShops] = useState(null);
  const [error, setError] = useState("");
  const [locating, setLocating] = useState(false);
  const [recent, setRecent] = useState([]);
  const newestLoad = useRef(0);

  useEffect(() => {
    fetchCategories().then(setCategories).catch(() => {});
    listRecentShops().then(setRecent).catch(() => {}); // quick access only; the page works without it
    fetchAddresses()
      .then((list) => {
        setAddresses(list);
        const preferred = list.find((a) => a.isDefault) ?? list[0];
        if (!readPlace() && preferred) choose({ label: preferred.label, latitude: preferred.latitude, longitude: preferred.longitude });
      })
      .catch(() => {});
  }, []);

  function choose(p) {
    sessionStorage.setItem(PLACE_KEY, JSON.stringify(p));
    setPlace(p);
  }

  function useMyLocation() {
    if (!navigator.geolocation) return setError("This browser cannot share your location. Choose a saved address instead.");
    setLocating(true);
    setError("");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        choose({ label: "My location", latitude: pos.coords.latitude, longitude: pos.coords.longitude });
      },
      () => {
        setLocating(false);
        setError("Location permission was denied. Choose a saved address instead.");
      },
      { enableHighAccuracy: true, timeout: 15000 },
    );
  }

  // Answers can arrive in a different order than the searches were sent; only the newest one is shown.
  const load = useCallback(async () => {
    const turn = ++newestLoad.current;
    const show = (list) => turn === newestLoad.current && setShops(list);
    setError("");
    setShops(null);
    try {
      if (tab === "favorites") show(await listFavoriteShops());
      else if (place) show(await searchShops({ latitude: place.latitude, longitude: place.longitude, radiusKm, q: q || undefined, categoryId: categoryId || undefined }));
      else show([]);
    } catch (e) {
      if (turn !== newestLoad.current) return;
      setError(getErrorMessage(e));
      setShops([]);
    }
  }, [tab, place, radiusKm, q, categoryId]);

  useEffect(() => {
    load();
  }, [load]);

  function onFavorite(id, favorite) {
    setShops((list) => (tab === "favorites" && !favorite ? list.filter((s) => s.id !== id) : list.map((s) => (s.id === id ? { ...s, favorite } : s))));
  }

  return (
    <div className="max-w-6xl">
      <PageHeader
        icon={Store}
        title="Shops"
        subtitle="Find verified local businesses, see what they offer and save your favorites."
        actions={
          <Segmented
            label="Shops"
            value={tab}
            onChange={setTab}
            options={[
              { value: "nearby", label: "Nearby" },
              { value: "favorites", label: "Favorites" },
            ]}
          />
        }
      />

      {tab === "nearby" && <RecentShops shops={recent} />}

      {tab === "nearby" && (
        <div className="mb-5 space-y-4 rounded-3xl border border-line/70 bg-surface p-4 shadow-card sm:p-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="mr-1 text-xs font-semibold tracking-wide text-ink-muted uppercase">Near</span>
            <button
              type="button"
              onClick={useMyLocation}
              disabled={locating}
              aria-pressed={place?.label === "My location"}
              className={`inline-flex min-h-10 items-center gap-2 rounded-full border px-4 text-sm font-semibold transition-all ${place?.label === "My location" ? "border-navy-900 bg-navy-900 text-white shadow-lift" : "border-line bg-surface text-ink-secondary hover:text-ink"}`}
            >
              {locating ? <Spinner className="h-4 w-4" /> : <LocateFixed aria-hidden="true" className="h-4 w-4" />} My location
            </button>
            {addresses.map((a) => {
              const on = place?.label === a.label && place?.latitude === a.latitude;
              return (
                <button
                  key={a.id}
                  type="button"
                  aria-pressed={on}
                  onClick={() => choose({ label: a.label, latitude: a.latitude, longitude: a.longitude })}
                  className={`inline-flex min-h-10 max-w-[14rem] items-center gap-2 truncate rounded-full border px-4 text-sm font-semibold transition-all ${on ? "border-navy-900 bg-navy-900 text-white shadow-lift" : "border-line bg-surface text-ink-secondary hover:text-ink"}`}
                >
                  <MapPin aria-hidden="true" className="h-4 w-4 shrink-0" /> <span className="truncate">{a.label}</span>
                </button>
              );
            })}
          </div>
          <div className="grid gap-3 lg:grid-cols-[minmax(0,1fr)_220px_auto]">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setQ(query.trim());
              }}
              className="flex gap-2"
            >
              <label className="relative flex-1">
                <span className="sr-only">Search shops</span>
                <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-muted" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search by shop name"
                  maxLength={80}
                  className="min-h-11 w-full rounded-full border border-line/80 bg-surface pr-3 pl-9 text-sm focus:border-brand-500 focus:ring-4 focus:ring-brand-100 focus:outline-none"
                />
              </label>
              <button type="submit" className="min-h-11 rounded-full bg-brand-600 px-5 shadow-brand transition-all hover:-translate-y-px text-sm font-semibold text-white hover:bg-brand-700 dark:hover:bg-brand-500">
                Search
              </button>
            </form>
            {categories.length > 0 && (
              <label className="block">
                <span className="sr-only">Category</span>
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="min-h-11 w-full rounded-full border border-line/80 bg-surface px-3 text-sm focus:border-brand-500 focus:ring-4 focus:ring-brand-100 focus:outline-none"
                >
                  <option value="">All categories</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <Segmented label="Distance" value={radiusKm} onChange={setRadiusKm} options={RADIUS.map((r) => ({ value: r, label: `${r} km` }))} />
          </div>
        </div>
      )}

      <Alert type="error" className="mb-4">{error}</Alert>
      {tab === "nearby" && !place && (
        <EmptyState icon={LocateFixed} title="Where should we look?" text='Tap "My location" or one of your saved addresses to see shops near you.' />
      )}
      {shops === null && (
          <ListSkeleton label="Loading shops…" />
)}
      {shops?.length === 0 && (tab === "favorites" || place) && (
        <EmptyState
          icon={tab === "favorites" ? Heart : Store}
          title={tab === "favorites" ? "No favorite shops yet" : "No shops found"}
          text={tab === "favorites" ? "Tap the heart on any shop to save it here." : "Try a larger distance, another category or a different name."}
        />
      )}
      {shops?.length > 0 && (
        <>
          <p className="mb-3 text-sm text-ink-muted">
            {shops.length} {shops.length === 1 ? "shop" : "shops"}
            {tab === "nearby" && place ? ` within ${radiusKm} km of ${place.label}` : ""}
          </p>
          <ul className="stagger grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {shops.map((s, i) => (
              <ShopCard key={s.id} shop={s} index={i} onFavorite={onFavorite} />
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
