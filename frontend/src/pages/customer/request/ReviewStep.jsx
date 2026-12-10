import CategoryIcon from "../../../components/CategoryIcon.jsx";

function Row({ label, children, onEdit }) {
  return (
    <div className="flex items-start justify-between gap-3 py-3">
      <div className="min-w-0">
        <dt className="text-xs text-ink-muted">{label}</dt>
        <dd className="mt-0.5 text-sm font-medium break-words whitespace-pre-line">{children}</dd>
      </div>
      {onEdit && (
        <button type="button" onClick={onEdit} className="min-h-11 shrink-0 px-2 text-sm font-semibold text-brand-600 hover:text-brand-700">
          Edit
        </button>
      )}
    </div>
  );
}

export default function ReviewStep({ draft, categories, goTo }) {
  const category = categories.find((c) => c.id === draft.categoryId);
  const service = category?.services.find((s) => s.id === draft.serviceId);
  const photos = draft.photos.filter((p) => p.id);
  const when =
    draft.preferredTime === "ASAP"
      ? "As soon as possible"
      : new Date(draft.preferredAtLocal).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

  return (
    <div>
      <p className="mb-2 text-sm text-ink-secondary">Please check everything before sending.</p>
      <dl className="divide-y divide-line">
        <Row label="Service" onEdit={() => goTo(0)}>
          <span className="inline-flex items-center gap-2">
            <CategoryIcon name={category?.icon} className="h-4 w-4 text-brand-600" /> {category?.name}
          </span>
        </Row>
        <Row label="Problem type" onEdit={() => goTo(0)}>{service?.name ?? "Something else"}</Row>
        <Row label="Description" onEdit={() => goTo(0)}>
          <span dir="auto" className="block whitespace-pre-line">{draft.description}</span>
        </Row>
        <Row label="Photos" onEdit={() => goTo(0)}>
          {photos.length === 0 ? (
            "No photos"
          ) : (
            <span className="mt-1 flex flex-wrap gap-2">
              {photos.map((p) => (
                <img key={p.key} src={p.preview} alt="Problem photo" className="h-16 w-16 rounded-lg object-cover" />
              ))}
            </span>
          )}
        </Row>
        <Row label="Location" onEdit={() => goTo(1)}>{[draft.location.addressLine, draft.location.city].filter(Boolean).join(", ")}</Row>
        <Row label="Search radius" onEdit={() => goTo(1)}>{draft.radiusKm} km</Row>
        <Row label="Provider response time" onEdit={() => goTo(1)}>{draft.responseWindowMinutes} minutes</Row>
        <Row label="Preferred time" onEdit={() => goTo(1)}>{when}</Row>
      </dl>
    </div>
  );
}
