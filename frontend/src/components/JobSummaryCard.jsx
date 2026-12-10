import { Clock, HardHat, MapPin, Phone, User } from "lucide-react";
import Card from "./ui/Card.jsx";
import { arrivalLabel, formatPrice } from "./OfferCards.jsx";

// After acceptance. Customer view shows the business; provider view shows the customer and address.
export default function JobSummaryCard({ job, preferredAt, audience }) {
  const forProvider = audience === "provider";
  const phone = forProvider ? job.customer.phone : job.provider.phone;
  return (
    <Card>
      <h2 className="font-semibold text-teal">{forProvider ? "Offer accepted — job assigned" : "Provider assigned"}</h2>
      <p className="mt-1 text-sm text-ink-secondary">
        {forProvider ? "Send your worker to the customer. Job steps come in the next update." : "Your provider has been notified and will send the worker."}
      </p>
      <ul className="mt-4 space-y-3 text-sm">
        <li className="flex gap-3">
          <User aria-hidden="true" className="h-5 w-5 shrink-0 text-ink-muted" />
          <span className="font-medium">{forProvider ? job.customer.fullName : job.provider.businessName}</span>
        </li>
        {phone && (
          <li className="flex gap-3">
            <Phone aria-hidden="true" className="h-5 w-5 shrink-0 text-ink-muted" />
            <a href={`tel:${phone}`} className="font-medium text-brand-600 hover:underline">
              {phone}
            </a>
          </li>
        )}
        {forProvider && !phone && job.customer.email && (
          <li className="flex gap-3">
            <Phone aria-hidden="true" className="h-5 w-5 shrink-0 text-ink-muted" />
            <a href={`mailto:${job.customer.email}`} className="font-medium text-brand-600 hover:underline">
              {job.customer.email}
            </a>
          </li>
        )}
        {forProvider && (
          <li className="flex gap-3">
            <MapPin aria-hidden="true" className="h-5 w-5 shrink-0 text-ink-muted" />
            <span>
              {[job.location.addressLine, job.location.city].filter(Boolean).join(", ")}{" "}
              <a
                href={`https://www.openstreetmap.org/?mlat=${job.location.latitude}&mlon=${job.location.longitude}#map=17/${job.location.latitude}/${job.location.longitude}`}
                target="_blank"
                rel="noreferrer"
                className="font-medium text-brand-600 hover:underline"
              >
                Open map
              </a>
            </span>
          </li>
        )}
        <li className="flex gap-3">
          <HardHat aria-hidden="true" className="h-5 w-5 shrink-0 text-ink-muted" />
          <span>{job.worker.fullName}</span>
        </li>
        <li className="flex gap-3">
          <Clock aria-hidden="true" className="h-5 w-5 shrink-0 text-ink-muted" />
          <span>{arrivalLabel(job, preferredAt)}</span>
        </li>
      </ul>
      <p className="mt-4 text-lg font-bold">
        {formatPrice(job.estimatedPrice)} <span className="text-sm font-normal text-ink-muted">estimate before inspection</span>
      </p>
    </Card>
  );
}
