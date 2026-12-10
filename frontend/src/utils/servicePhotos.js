// Free Pexels photos (see public/images/CREDITS.md), matched to service categories by name.
const PHOTOS = [
  [/plumb|water/i, "/images/plumbing.webp"],
  [/electric(al)?$|^electrical/i, "/images/electrical.webp"],
  [/\bac\b|fridge|air ?con/i, "/images/ac-repair.webp"],
  [/clean/i, "/images/cleaning.webp"],
  [/car|motor|vehicle|mechanic/i, "/images/car-repair.webp"],
  [/mobile|laptop|electronic/i, "/images/mobile-repair.webp"],
];

export const HERO_PHOTOS = {
  handyman: "/images/handyman.webp",
  worker: "/images/worker.webp",
  electrician: "/images/electrician.webp",
};

export const FALLBACK_PHOTO = "/images/tools.webp";

export function photoFor(name = "") {
  return PHOTOS.find(([re]) => re.test(name))?.[1] ?? null;
}

// Best photo for a list of categories, falling back to a general tools photo.
export function coverFor(categories = []) {
  return categories.map((c) => photoFor(c.name)).find(Boolean) ?? FALLBACK_PHOTO;
}

// Categories that have a photo, in a stable showcase order.
export const FEATURED = ["Plumbing", "Electrical", "AC & Fridge", "Cleaning", "Car Services", "Mobile & Laptop"];
