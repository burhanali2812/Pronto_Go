// Small shared pieces for job screens (customer, provider, worker).
import { apiFileUrl } from "../../services/api.js";
import { formatPrice } from "../OfferCards.jsx";
import Card from "../ui/Card.jsx";

export const JOB_STATUS = {
  ASSIGNED: { label: "Worker assigned", cls: "bg-brand-50 text-brand-700" },
  ON_THE_WAY: { label: "On the way", cls: "bg-amber-50 text-amber-700" },
  INSPECTION: { label: "Inspecting", cls: "bg-amber-50 text-amber-700" },
  PRICE_APPROVAL_PENDING: { label: "New price — waiting for customer", cls: "bg-red-50 text-red-700" },
  IN_PROGRESS: { label: "Work in progress", cls: "bg-brand-50 text-brand-700" },
  COMPLETED: { label: "Work finished — payment due", cls: "bg-emerald-50 text-teal" },
  PAID: { label: "Paid", cls: "bg-emerald-50 text-teal" },
  INSPECTION_ONLY: { label: "Inspection only", cls: "bg-slate-100 text-ink-secondary" },
  CANCELLED: { label: "Cancelled", cls: "bg-red-50 text-red-700" },
  DISPUTED: { label: "Disputed", cls: "bg-red-50 text-red-700" },
};

export const FINDING_LABELS = {
  AS_DESCRIBED: "Problem as described",
  BIGGER_PROBLEM: "Bigger problem",
  NEEDS_PARTS: "Needs new parts",
  DIFFERENT_PROBLEM: "Different problem",
};

export function JobStatusBadge({ status, paid }) {
  const s = JOB_STATUS[status] ?? JOB_STATUS.ASSIGNED;
  const label = status === "INSPECTION_ONLY" && paid ? "Inspection only — fee paid" : s.label;
  return <span className={`inline-flex items-center gap-1.5 rounded px-2 py-1 text-[11px] leading-none font-semibold before:h-[5px] before:w-[5px] before:rounded-full before:bg-current ${s.cls}`}>{label}</span>;
}

export const priceTypeLabel = (job) => (job.priceType === "ESTIMATE" ? "Estimate — final price after inspection" : "Fixed price");

const when = (d) => new Date(d).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

// Clear money summary: what was offered, what is agreed, what is due or paid.
export function PriceSummary({ job }) {
  const rows = [[job.priceType === "ESTIMATE" ? "Estimate in offer" : "Fixed price in offer", formatPrice(job.estimatedPrice)]];
  if (job.agreedPrice !== job.estimatedPrice) rows.push(["Approved new price", formatPrice(job.agreedPrice)]);
  if (job.priceType === "ESTIMATE") rows.push(["Inspection fee (only if work is not done)", formatPrice(job.inspectionFee ?? 0)]);
  return (
    <Card>
      <h2 className="font-semibold">Price</h2>
      <dl className="mt-3 space-y-2 text-sm">
        {rows.map(([k, v]) => (
          <div key={k} className="flex justify-between gap-3">
            <dt className="text-ink-secondary">{k}</dt>
            <dd className="font-medium tabular-nums">{v}</dd>
          </div>
        ))}
        {job.amountPaid != null ? (
          <div className="flex justify-between gap-3 border-t border-line pt-2 text-base">
            <dt className="font-semibold">Paid in cash</dt>
            <dd className="font-bold text-teal tabular-nums">{formatPrice(job.amountPaid)}</dd>
          </div>
        ) : job.amountDue != null ? (
          <div className="flex justify-between gap-3 border-t border-line pt-2 text-base">
            <dt className="font-semibold">Amount to pay</dt>
            <dd className="font-bold tabular-nums">{formatPrice(job.amountDue)}</dd>
          </div>
        ) : (
          <div className="flex justify-between gap-3 border-t border-line pt-2">
            <dt className="font-semibold">Agreed price</dt>
            <dd className="font-bold tabular-nums">{formatPrice(job.agreedPrice)}</dd>
          </div>
        )}
      </dl>
      {job.priceRevisions.length > 0 && (
        <div className="mt-4">
          <h3 className="text-sm font-medium">Price changes</h3>
          <ul className="mt-2 space-y-2 text-sm">
            {job.priceRevisions.map((r) => (
              <li key={r.id} className="rounded-lg bg-page p-3">
                <p className="flex flex-wrap justify-between gap-2">
                  <span className="font-medium tabular-nums">{formatPrice(r.amount)}</span>
                  <span className={r.status === "APPROVED" ? "text-teal" : r.status === "REJECTED" ? "text-red-700" : "text-amber-700"}>
                    {r.status === "PENDING" ? "Waiting for customer" : r.status === "APPROVED" ? "Approved" : "Declined"}
                  </span>
                </p>
                {r.reason && <p dir="auto" className="mt-1 text-ink-secondary">{r.reason}</p>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}

export function InspectionFindings({ job }) {
  if (!job.inspection.findings.length) return null;
  return (
    <Card>
      <h2 className="font-semibold">Inspection</h2>
      <ul className="mt-2 flex flex-wrap gap-2">
        {job.inspection.findings.map((f) => (
          <li key={f} className="rounded-full bg-slate-100 px-3 py-1 text-sm">
            {FINDING_LABELS[f] ?? f}
          </li>
        ))}
      </ul>
      {job.inspection.note && <p dir="auto" className="mt-2 text-sm text-ink-secondary">{job.inspection.note}</p>}
    </Card>
  );
}

export function JobPhotos({ photos, title = "Finished work photos" }) {
  if (!photos.length) return null;
  return (
    <Card>
      <h2 className="font-semibold">{title}</h2>
      <ul className="mt-3 grid grid-cols-3 gap-2">
        {photos.map((p) => (
          <li key={p.id}>
            <a href={apiFileUrl(p.url)} target="_blank" rel="noreferrer" className="block aspect-square overflow-hidden rounded-lg border border-line bg-slate-100">
              <img src={apiFileUrl(p.url)} alt="Finished work" loading="lazy" className="h-full w-full object-cover" />
            </a>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export function JobTimeline({ history }) {
  return (
    <Card>
      <h2 className="font-semibold">Timeline</h2>
      <ol className="mt-3 space-y-3 border-l-2 border-line pl-4">
        {history.map((h) => (
          <li key={h.id} className="relative text-sm">
            <span aria-hidden="true" className="absolute top-1.5 -left-[1.4rem] h-2.5 w-2.5 rounded-full bg-brand-600" />
            <p className="font-medium">{h.note ?? JOB_STATUS[h.toStatus]?.label ?? h.toStatus}</p>
            <p className="text-xs text-ink-muted">
              {when(h.createdAt)}
              {h.by ? ` · ${h.by.fullName}` : ""}
            </p>
          </li>
        ))}
      </ol>
    </Card>
  );
}
