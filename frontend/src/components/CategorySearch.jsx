import { Search, X } from "lucide-react";

const normalize = (text) => (text ?? "").toLowerCase().replace(/\s+/g, " ").trim();

// Services whose name (or one of its problem types) contains the search words.
// Already chosen services (keepIds) always stay in the list so they can be unselected.
export function filterCategories(categories, query, keepIds = []) {
  const words = normalize(query).split(/[^a-z0-9]+/).filter(Boolean);
  if (words.length === 0) return categories;
  return categories.filter((c) => {
    if (keepIds.includes(c.id)) return true;
    // Each search word must start a word in the name or problem types ("ac" finds AC, not "machine").
    const textWords = normalize([c.name, ...(c.services ?? []).map((s) => s.name)].join(" ")).split(/[^a-z0-9]+/);
    return words.every((w) => textWords.some((t) => t.startsWith(w)));
  });
}

// Live search box for the service list. Enter does not submit the surrounding form.
export default function CategorySearch({ value, onChange, label = "Search services" }) {
  return (
    <label className="relative mb-2.5 block">
      <span className="sr-only">{label}</span>
      <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-ink-muted" />
      <input
        type="text"
        inputMode="search"
        enterKeyHint="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.preventDefault();
          if (e.key === "Escape" && value) onChange("");
        }}
        placeholder="Search, e.g. plumber, AC, leak"
        maxLength={60}
        autoComplete="off"
        className="min-h-11 w-full rounded-full border border-line/80 bg-surface pr-11 pl-10 text-sm focus:border-brand-500 focus:ring-4 focus:ring-brand-100 focus:outline-none"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="Clear search"
          className="absolute top-1/2 right-1 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full text-ink-muted hover:bg-page hover:text-ink"
        >
          <X aria-hidden="true" className="h-4 w-4" />
        </button>
      )}
    </label>
  );
}

// Shown when nothing matches.
export function NoCategoryMatch({ query, onClear }) {
  return (
    <p className="rounded-2xl border border-dashed border-line bg-page/60 p-3 text-sm text-ink-secondary">
      No service matches “{query.trim()}”.{" "}
      <button type="button" onClick={onClear} className="font-semibold text-brand-700 underline-offset-2 hover:underline">
        Show all services
      </button>
    </p>
  );
}
