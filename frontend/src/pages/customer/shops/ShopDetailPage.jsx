import { useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import { ImageOff, MapPin, Navigation, Package, Phone, Plus } from "lucide-react";
import { getShop } from "../../../services/shop.service.js";
import { getErrorMessage } from "../../../services/api.js";
import { formatPrice } from "../../../components/OfferCards.jsx";
import FavoriteButton from "../../../components/FavoriteButton.jsx";
import Card from "../../../components/ui/Card.jsx";
import Alert from "../../../components/ui/Alert.jsx";
import Spinner from "../../../components/ui/Spinner.jsx";
import CategoryIcon from "../../../components/CategoryIcon.jsx";
import PageHeader from "../../../components/ui/PageHeader.jsx";
import EmptyState from "../../../components/ui/EmptyState.jsx";
import { coverFor } from "../../../utils/servicePhotos.js";
import { formatPhone } from "../../../utils/phone.js";

function Catalog({ title, items }) {
  if (!items.length) return null;
  return (
    <Card>
      <h2 className="flex items-baseline justify-between font-semibold">
        {title} <span className="text-xs font-normal text-ink-muted">{items.length}</span>
      </h2>
      <ul className="mt-3 divide-y divide-line">
        {items.map((i) => (
          <li key={i.id} className="flex gap-3 py-3 first:pt-0 last:pb-0">
            <span className="h-16 w-16 shrink-0 overflow-hidden rounded-2xl bg-page">
              {i.imageUrl ? <img src={i.imageUrl} alt="" loading="lazy" className="h-full w-full object-cover" /> : <ImageOff aria-hidden="true" className="m-5 h-6 w-6 text-ink-muted/40" />}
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
  const cover = coverFor(shop.categories);
  return (
    <div className="max-w-6xl">
      <PageHeader
        back={{ to: "/app/shops", label: "Shops" }}
        icon={(props) => <CategoryIcon name={shop.categories[0]?.icon} {...props} />}
        title={shop.name}
        badge={
          shop.isOpen && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-50 px-2 py-1 text-[11px] leading-none font-semibold text-teal before:h-[5px] before:w-[5px] before:rounded-full before:bg-current">
              Taking requests now
            </span>
          )
        }
        subtitle={shop.categories.map((c) => c.name).join(" · ")}
        actions={<FavoriteButton shopId={shop.id} favorite={shop.favorite} onChange={(favorite) => setShop((s) => ({ ...s, favorite }))} />}
      />

      <div aria-hidden="true" className="relative mb-5 h-40 overflow-hidden rounded-3xl bg-hero shadow-card sm:h-52">
        {cover ? <img src={cover} alt="" decoding="async" className="h-full w-full object-cover" /> : <div className="bg-dots-light absolute inset-0" />}
        <div className="absolute inset-0 bg-gradient-to-r from-navy-950/70 via-navy-950/20 to-transparent" />
        <p className="absolute bottom-4 left-5 max-w-sm text-sm font-medium text-white/90 sm:bottom-6 sm:left-7 sm:text-base">
          {shop.isOpen ? "Online now — this shop may send you an offer when you request one of its services nearby." : "Browse what this shop offers and save it for later."}
        </p>
      </div>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-5">
          <Catalog title="Services" items={services} />
          <Catalog title="Products" items={products} />
          {shop.items.length === 0 && <EmptyState icon={Package} title="No catalog yet" text="This shop has not listed its services or products yet. You can still call them or send a request." />}
        </div>

        <aside className="space-y-5 xl:sticky xl:top-24">
          <Card>
            <h2 className="font-semibold">About</h2>
            {shop.about && (
              <p dir="auto" className="mt-2 text-left text-sm whitespace-pre-line text-ink-secondary">
                {shop.about}
              </p>
            )}
            <p className="mt-3 flex gap-2 text-sm text-ink-secondary">
              <MapPin aria-hidden="true" className="h-5 w-5 shrink-0 text-ink-muted" />
              {[shop.addressLine, shop.city].filter(Boolean).join(", ")}
            </p>
            <div className="mt-4 grid gap-2">
              {shop.phone && (
                <a href={`tel:${shop.phone}`} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-line/80 text-sm font-semibold text-brand-700 transition-colors hover:bg-brand-50">
                  <Phone aria-hidden="true" className="h-4 w-4" /> Call {formatPhone(shop.phone)}
                </a>
              )}
              <a
                href={`https://www.openstreetmap.org/?mlat=${shop.latitude}&mlon=${shop.longitude}#map=17/${shop.latitude}/${shop.longitude}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-line/80 text-sm font-semibold text-brand-700 transition-colors hover:bg-brand-50"
              >
                <Navigation aria-hidden="true" className="h-4 w-4" /> Open map
              </a>
            </div>
          </Card>

          <div className="rounded-3xl bg-hero p-5 text-white shadow-card">
            <p className="font-semibold">Need something fixed?</p>
            <p className="mt-1 text-sm text-white/75">Requests go to all verified providers near you, so you can compare offers.</p>
            <Link to="/app/request/new" className="mt-4 flex min-h-11 items-center justify-center gap-2 rounded-full bg-white text-sm font-bold text-navy-900 shadow-lift transition-all hover:-translate-y-px">
              <Plus aria-hidden="true" className="h-4 w-4" /> Request a service
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}
