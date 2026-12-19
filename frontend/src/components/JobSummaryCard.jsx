import { Link } from "react-router";
import { ChevronRight, Clock, HardHat, MapPin, Phone, User } from "lucide-react";
import Card from "./ui/Card.jsx";
import { arrivalLabel, formatPrice } from "./OfferCards.jsx";
import { JobStatusBadge } from "./job/JobParts.jsx";
import { formatPhone } from "../utils/phone.js";

// After acceptance. Customer view shows the business; provider view shows the customer and address.
export default function JobSummaryCard({ job, preferredAt, audience, showJobLink = true }) {
  const forProvider = audience === "provider";
  const phone = forProvider ? job.customer.phone : job.provider.phone;
  const cancelled = job.status === "CANCELLED";
  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold text-teal">{forProvider ? (cancelled ? "Job cancelled" : "Offer accepted — job assigned") : "Your provider"}</h2>
        <JobStatusBadge status={job.status} paid={Boolean(job.paidAt)} />
      </div>
      <p className="mt-1 text-sm text-ink-secondary">
        {cancelled
          ? forProvider
            ? "This job is closed and the worker is free for other jobs."
            : "This job is closed. The worker is no longer coming."
          : forProvider
            ? "Your worker sees the job and updates each step."
            : "The worker updates each step here as the job moves on."}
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
              {formatPhone(phone)}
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
        {!cancelled && (
          <li className="flex gap-3">
            <Clock aria-hidden="true" className="h-5 w-5 shrink-0 text-ink-muted" />
            <span>{arrivalLabel(job, preferredAt)}</span>
          </li>
        )}
      </ul>
      <p className="mt-4 text-lg font-bold">
        {formatPrice(job.agreedPrice ?? job.estimatedPrice)}{" "}
        <span className="text-sm font-normal text-ink-muted">{job.priceType === "ESTIMATE" ? "estimate — final price after inspection" : "fixed price"}</span>
      </p>
      {forProvider && showJobLink && (
        <Link to={`/provider/jobs/${job.id}`} className="mt-3 inline-flex min-h-11 items-center gap-1 text-sm font-medium text-brand-600 hover:underline">
          Open job <ChevronRight aria-hidden="true" className="h-4 w-4" />
        </Link>
      )}
    </Card>
  );
}
