import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import { ArrowLeft, ImageOff, MapPin, Navigation, Phone, Plus } from "lucide-react";
import { getShop } from "../../../services/shop.service.js";
import { getErrorMessage } from "../../../services/api.js";
import { formatPrice } from "../../../components/OfferCards.jsx";
import FavoriteButton from "../../../components/FavoriteButton.jsx";
import Card from "../../../components/ui/Card.jsx";
import Alert from "../../../components/ui/Alert.jsx";
import Spinner from "../../../components/ui/Spinner.jsx";

function Catalog({ title, items }) {
  if (!items.length) return null;
  return (
    <Card>
      <h2 className="font-semibold">{title}</h2>
      <ul className="mt-3 divide-y divide-line">
        {items.map((i) => (
          <li key={i.id} className="flex gap-3 py-3 first:pt-0 last:pb-0">
            <span className="h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-slate-100">
              {i.imageUrl ? <img src={i.imageUrl} alt="" loading="lazy" className="h-full w-full object-cover" /> : <ImageOff aria-hidden="true" className="m-5 h-6 w-6 text-slate-300" />}
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-baseline justify-between gap-x-3">
                <span className="font-medium break-words">{i.name}</span>
                <span className="text-sm font-semibold tabular-nums">{i.priceAmount != null ? formatPrice(i.priceAmount) : <span className="font-normal text-ink-muted">Price on request</span>}</span>
              </span>
              {i.description && <span dir="auto" className="mt-0.5 block text-sm break-words text-ink-secondary">{i.description}</span>}
            </span>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export default function ShopDetailPage() {
  const { id } = useParams();
  const [shop, setShop] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    getShop(id)
      .then(setShop)
      .catch((e) => setError(getErrorMessage(e)));
  }, [id]);

  if (error) return <Alert type="error">{error}</Alert>;
  if (!shop) {
    return (
      <div className="py-12 text-center text-brand-600">
        <Spinner label="Loading shop…" />
      </div>
    );
  }

  const services = shop.items.filter((i) => i.type === "SERVICE");
  const products = shop.items.filter((i) => i.type === "PRODUCT");
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <Link to="/app/shops" className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-ink-secondary hover:text-ink">
        <ArrowLeft aria-hidden="true" className="h-4 w-4" /> Shops
      </Link>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl font-bold tracking-tight break-words sm:text-2xl">{shop.name}</h1>
          <p className="text-sm text-ink-secondary">{shop.categories.map((c) => c.name).join(" · ")}</p>
          {shop.isOpen && <span className="mt-2 inline-flex rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-teal">Taking requests now</span>}
        </div>
        <FavoriteButton shopId={shop.id} favorite={shop.favorite} onChange={(favorite) => setShop((s) => ({ ...s, favorite }))} />
      </div>

      <Card>
        {shop.about && <p dir="auto" className="text-sm whitespace-pre-line">{shop.about}</p>}
        <p className={`flex gap-2 text-sm text-ink-secondary ${shop.about ? "mt-3" : ""}`}>
          <MapPin aria-hidden="true" className="h-5 w-5 shrink-0 text-ink-muted" />
          {[shop.addressLine, shop.city].filter(Boolean).join(", ")}
        </p>
        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          {shop.phone && (
            <a href={`tel:${shop.phone}`} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-line font-semibold text-brand-700 hover:bg-slate-50">
              <Phone aria-hidden="true" className="h-4 w-4" /> Call {shop.phone}
            </a>
          )}
          <a
            href={`https://www.openstreetmap.org/?mlat=${shop.latitude}&mlon=${shop.longitude}#map=17/${shop.latitude}/${shop.longitude}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-line font-semibold text-brand-700 hover:bg-slate-50"
          >
            <Navigation aria-hidden="true" className="h-4 w-4" /> Open map
          </a>
        </div>
      </Card>

      <Catalog title="Services" items={services} />
      <Catalog title="Products" items={products} />
      {shop.items.length === 0 && <p className="rounded-xl border border-line bg-white p-6 text-center text-sm text-ink-secondary">This shop has not added its catalog yet.</p>}

      <Link to="/app/request/new" className="flex min-h-12 items-center justify-center gap-2 rounded-lg bg-brand-600 font-semibold text-white hover:bg-brand-700">
        <Plus aria-hidden="true" className="h-4 w-4" /> Request a service
      </Link>
      <p className="text-center text-xs text-ink-muted">Requests go to all verified providers near you, so you can compare offers.</p>
    </div>
  );
}
