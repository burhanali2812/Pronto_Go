// "Send again": fills the new-request form from one of the customer's past requests.
import { copyRequestImage } from "../../../services/request.service.js";
import { apiFileUrl, getErrorMessage } from "../../../services/api.js";
import { toLocalInput } from "../../../utils/dates.js";

const sameAddress = (a, l) => a.addressLine === l.addressLine && a.latitude === l.latitude && a.longitude === l.longitude;

// Services or options that no longer exist are left out, so the customer is asked to choose again.
export function draftFromRequest(r, { categories, options, addresses }) {
  const services = r.services
    .map((s) => ({ category: categories.find((c) => c.id === s.category.id), serviceId: s.service?.id ?? null }))
    .filter((s) => s.category)
    .map(({ category, serviceId }) => ({
      categoryId: category.id,
      serviceId: serviceId === null || category.services.some((p) => p.id === serviceId) ? serviceId : undefined,
    }));
  // A chosen time that has passed is cleared: the customer must pick a new one.
  const at = r.preferredAt ? new Date(r.preferredAt) : null;
  const timeStillValid = at && at.getTime() > Date.now() + options.scheduleMinLeadMinutes * 60000;
  return {
    services,
    description: r.description,
    usedVoice: r.usedVoice,
    addressId: addresses.find((a) => sameAddress(a, r.location))?.id ?? null,
    location: { ...r.location, city: r.location.city ?? "" },
    ...(options.radiusOptionsKm.includes(r.radiusKm) && { radiusKm: r.radiusKm }),
    ...(options.responseWindowOptions.includes(r.responseWindowMinutes) && { responseWindowMinutes: r.responseWindowMinutes }),
    preferredTime: r.preferredTime,
    preferredAtLocal: timeStillValid ? toLocalInput(at) : "",
  };
}

// Photos belong to one request, so each is uploaded again for the new one. `change(fn)` updates the photo list.
export function copyPhotos(images, change) {
  const photos = images.map((img) => ({ key: crypto.randomUUID(), imageId: img.id, preview: apiFileUrl(img.url), progress: 0 }));
  change(() => photos.map(({ imageId, ...photo }) => photo));
  const update = (key, patch) => change((list) => list.map((p) => (p.key === key ? { ...p, ...patch } : p)));
  for (const { key, imageId } of photos) {
    copyRequestImage(imageId, (progress) => update(key, { progress }))
      .then((img) => update(key, { id: img.id, progress: 100 }))
      .catch((error) => update(key, { error: getErrorMessage(error) }));
  }
}
