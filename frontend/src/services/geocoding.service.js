// Reverse geocoding with OpenStreetMap Nominatim. Called only when the user sets the pin
// (never on every map move) to respect Nominatim's usage policy (max 1 request/second).
let lastCall = 0;

export async function reverseGeocode(lat, lng, signal) {
  const wait = Math.max(0, 1100 - (Date.now() - lastCall));
  if (wait) await new Promise((r) => setTimeout(r, wait));
  lastCall = Date.now();

  const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`;
  const res = await fetch(url, { signal, headers: { "Accept-Language": "en" } });
  if (!res.ok) throw new Error("Address lookup failed");
  const data = await res.json();
  const a = data.address ?? {};
  const line = [a.house_number, a.road, a.neighbourhood || a.suburb || a.quarter].filter(Boolean).join(", ");
  return {
    addressLine: line || data.display_name?.split(",").slice(0, 3).join(",").trim() || "",
    city: a.city || a.town || a.village || a.county || "",
  };
}
