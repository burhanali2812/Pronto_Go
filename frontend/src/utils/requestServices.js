// A request (or job) can be for up to 3 services. Older data only has `category` / `service`.
export function servicesOf(x) {
  if (x?.services?.length) return x.services;
  return x?.category ? [{ category: x.category, service: x.service ?? null }] : [];
}

// "Leaking pipe + Water Purifier": the problem type when chosen, otherwise the service name.
export function serviceTitle(x) {
  return servicesOf(x)
    .map((s) => s.service?.name ?? s.category?.name)
    .filter(Boolean)
    .join(" + ");
}

// "Plumbing + Water Purifier"
export function serviceNames(x) {
  return servicesOf(x)
    .map((s) => s.category?.name)
    .filter(Boolean)
    .join(" + ");
}
