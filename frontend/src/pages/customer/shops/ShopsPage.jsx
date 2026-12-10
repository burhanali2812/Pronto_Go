import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import { ChevronRight, LocateFixed, MapPin, Search, Store } from "lucide-react";
import { listFavoriteShops, searchShops } from "../../../services/shop.service.js";
import { fetchCategories } from "../../../services/auth.service.js";
import { fetchAddresses } from "../../../services/request.service.js";
import { getErrorMessage } from "../../../services/api.js";
import ChoiceChips from "../../../components/ChoiceChips.jsx";
import CategoryIcon from "../../../components/CategoryIcon.jsx";
import FavoriteButton from "../../../components/FavoriteButton.jsx";
import Alert from "../../../components/ui/Alert.jsx";
import Spinner from "../../../components/ui/Spinner.jsx";

const PLACE_KEY = "pg_shop_place";
const RADIUS = [5, 10, 20];

function ShopCard({ shop, onFavorite }) {
  return (
    <li>
      <Link to={`/app/shops/${shop.id}`} className="flex gap-3 rounded-xl border border-line bg-white p-4 shadow-sm hover:border-slate-300">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600">
          <CategoryIcon name={shop.categories[0]?.icon} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-start justify-between gap-2">
            <span className="min-w-0">
              <span className="block truncate font-semibold">{shop.name}</span>
              <span className="block truncate text-xs text-ink-muted">{shop.categories.map((c) => c.name).join(" · ")}</span>
            </span>
            <FavoriteButton shopId={shop.id} favorite={shop.favorite} onChange={(f) => onFavorite(shop.id, f)} />
          </span>
          {shop.about && <span className="mt-1 line-clamp-2 block text-sm text-ink-secondary">{shop.about}</span>}
          <span className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-secondary">
            {shop.distanceKm != null && (
              <span className="flex items-center gap-1">
                <MapPin aria-hidden="true" className="h-3.5 w-3.5" /> {shop.distanceKm} km
              </span>
            )}
            {shop.city && <span>{shop.city}</span>}
            <span>{shop.itemCount} {shop.itemCount === 1 ? "item" : "items"}</span>
            {shop.isOpen && <span className="rounded-full bg-emerald-50 px-2 py-0.5 font-medium text-teal">Taking requests</span>}
          </span>
        </span>
        <ChevronRight aria-hidden="true" className="mt-3 h-4 w-4 shrink-0 text-ink-muted" />
      </Link>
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

  useEffect(() => {
    fetchCategories().then(setCategories).catch(() => {});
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

  const load = useCallback(async () => {
    setError("");
    setShops(null);
    try {
      if (tab === "favorites") setShops(await listFavoriteShops());
      else if (place) setShops(await searchShops({ latitude: place.latitude, longitude: place.longitude, radiusKm, q: q || undefined, categoryId: categoryId || undefined }));
      else setShops([]);
    } catch (e) {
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
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <h1 className="text-xl font-bold tracking-tight sm:text-2xl">Shops</h1>
        <p className="text-sm text-ink-secondary">Find verified local businesses, see what they offer and save your favorites.</p>
      </div>

      <div role="tablist" className="grid grid-cols-2 rounded-xl bg-slate-100 p-1 text-sm font-semibold">
        {[
          ["nearby", "Nearby"],
          ["favorites", "Favorites"],
        ].map(([value, label]) => (
          <button key={value} role="tab" aria-selected={tab === value} type="button" onClick={() => setTab(value)} className={`min-h-11 rounded-lg ${tab === value ? "bg-white text-ink shadow-sm" : "text-ink-secondary"}`}>
            {label}
          </button>
        ))}
      </div>

      {tab === "nearby" && (
        <div className="space-y-4 rounded-xl border border-line bg-white p-4">
          <div>
            <p className="mb-1.5 text-sm font-medium">Near</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={useMyLocation} disabled={locating} className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-medium ${place?.label === "My location" ? "border-brand-600 bg-brand-600 text-white" : "border-line bg-white"}`}>
                {locating ? <Spinner className="h-4 w-4" /> : <LocateFixed aria-hidden="true" className="h-4 w-4" />} My location
              </button>
              {addresses.map((a) => {
                const on = place?.label === a.label && place?.latitude === a.latitude;
                return (
                  <button key={a.id} type="button" onClick={() => choose({ label: a.label, latitude: a.latitude, longitude: a.longitude })} className={`min-h-11 max-w-[14rem] truncate rounded-full border px-4 text-sm font-medium ${on ? "border-brand-600 bg-brand-600 text-white" : "border-line bg-white"}`}>
                    {a.label}
                  </button>
                );
              })}
            </div>
          </div>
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
              <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search by shop name" maxLength={80} className="min-h-11 w-full rounded-lg border border-line bg-white pr-3 pl-9 text-sm focus:border-brand-600 focus:outline-none" />
            </label>
            <button type="submit" className="min-h-11 rounded-lg bg-brand-600 px-4 text-sm font-semibold text-white hover:bg-brand-700">
              Search
            </button>
          </form>
          <ChoiceChips label="Distance" options={RADIUS.map((r) => ({ value: r, label: `${r} km` }))} value={radiusKm} onChange={setRadiusKm} />
          {categories.length > 0 && (
            <label className="block text-sm font-medium">
              Category
              <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className="mt-1.5 min-h-11 w-full rounded-lg border border-line bg-white px-3 text-sm">
                <option value="">All categories</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>
      )}

      <Alert type="error">{error}</Alert>
      {tab === "nearby" && !place && <p className="rounded-xl border border-line bg-white p-6 text-center text-sm text-ink-secondary">Tap "My location" or a saved address to see shops near you.</p>}
      {shops === null && (
        <div className="py-8 text-center text-brand-600">
          <Spinner label="Loading shops…" />
        </div>
      )}
      {shops?.length === 0 && (tab === "favorites" || place) && (
        <div className="rounded-xl border border-line bg-white p-6 text-center">
          <Store aria-hidden="true" className="mx-auto h-8 w-8 text-ink-muted" />
          <p className="mt-2 text-sm text-ink-secondary">{tab === "favorites" ? "No favorite shops yet. Tap the heart on a shop to save it." : "No shops found. Try a larger distance or another category."}</p>
        </div>
      )}
      <ul className="space-y-3">
        {shops?.map((s) => (
          <ShopCard key={s.id} shop={s} onFavorite={onFavorite} />
        ))}
      </ul>
    </div>
  );
}
