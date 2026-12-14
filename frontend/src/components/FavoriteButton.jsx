import { useState } from "react";
import { Heart } from "lucide-react";
import { setFavorite } from "../services/shop.service.js";

export default function FavoriteButton({ shopId, favorite, onChange, className = "" }) {
  const [busy, setBusy] = useState(false);
  async function toggle(e) {
    e.preventDefault();
    e.stopPropagation();
    setBusy(true);
    try {
      onChange?.(await setFavorite(shopId, !favorite));
    } catch {
      /* keep the current state; the user can tap again */
    } finally {
      setBusy(false);
    }
  }
  return (
    <button
      type="button"
      onClick={toggle}
      disabled={busy}
      aria-pressed={favorite}
      aria-label={favorite ? "Remove from favorites" : "Add to favorites"}
      className={`grid h-11 w-11 shrink-0 place-items-center rounded-full border border-line/70 bg-surface shadow-card transition-transform hover:scale-105 active:scale-95 disabled:opacity-60 ${className}`}
    >
      <Heart aria-hidden="true" className={`h-5 w-5 ${favorite ? "fill-red-500 text-red-500" : "text-ink-muted"}`} />
    </button>
  );
}
