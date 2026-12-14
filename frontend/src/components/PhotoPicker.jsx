import { useEffect, useRef, useState } from "react";
import { ImagePlus, Loader2, X } from "lucide-react";
import { deleteRequestImage, uploadRequestImage } from "../services/request.service.js";
import { getErrorMessage } from "../services/api.js";
import { MAX_ORIGINAL_BYTES } from "../utils/compressImage.js";

const ACCEPT = "image/jpeg,image/png,image/webp";

// Each photo uploads immediately (private) and can be removed before the request is submitted.
// value: [{ key, id?, preview, progress, error }]
export default function PhotoPicker({ value, onChange, max }) {
  const inputRef = useRef(null);
  const [error, setError] = useState("");
  const latest = useRef(value);
  latest.current = value;

  useEffect(() => () => latest.current.forEach((p) => URL.revokeObjectURL(p.preview)), []);

  const update = (key, patch) => onChange((list) => list.map((p) => (p.key === key ? { ...p, ...patch } : p)));

  function handleFiles(e) {
    const files = [...(e.target.files ?? [])];
    e.target.value = "";
    setError("");
    const room = max - value.length;
    if (files.length > room) setError(`You can add up to ${max} photos.`);
    for (const file of files.slice(0, Math.max(0, room))) {
      if (!ACCEPT.split(",").includes(file.type)) {
        setError("Only JPG, PNG or WebP photos are allowed.");
        continue;
      }
      if (file.size > MAX_ORIGINAL_BYTES) {
        setError("Each photo must be 20 MB or smaller.");
        continue;
      }
      const key = crypto.randomUUID();
      onChange((list) => [...list, { key, preview: URL.createObjectURL(file), progress: 0 }]);
      uploadRequestImage(file, (progress) => update(key, { progress }))
        .then((img) => update(key, { id: img.id, progress: 100 }))
        .catch((err) => update(key, { error: getErrorMessage(err) }));
    }
  }

  async function remove(photo) {
    onChange((list) => list.filter((p) => p.key !== photo.key));
    URL.revokeObjectURL(photo.preview);
    if (photo.id) await deleteRequestImage(photo.id).catch(() => {});
  }

  return (
    <div>
      <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5">
        {value.map((p) => (
          <li key={p.key} className="relative aspect-square overflow-hidden rounded-2xl border border-line/70 bg-page">
            <img src={p.preview} alt="Problem photo" className={`h-full w-full object-cover ${p.id ? "" : "opacity-60"}`} />
            {!p.id && !p.error && (
              <span className="absolute inset-0 grid place-items-center text-xs font-semibold text-ink">
                <span className="flex flex-col items-center gap-1 rounded-full bg-surface/80 px-2 py-1">
                  <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" /> {p.progress}%
                </span>
              </span>
            )}
            {p.error && <span className="absolute inset-x-0 bottom-0 bg-red-600 p-1 text-[10px] leading-tight text-white">{p.error}</span>}
            <button
              type="button"
              onClick={() => remove(p)}
              aria-label="Remove photo"
              className="absolute top-1 right-1 grid h-8 w-8 place-items-center rounded-full bg-surface/90 text-ink shadow hover:bg-surface"
            >
              <X aria-hidden="true" className="h-4 w-4" />
            </button>
          </li>
        ))}
        {value.length < max && (
          <li>
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="flex aspect-square w-full flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-line bg-surface text-xs font-medium text-ink-secondary hover:border-brand-600 hover:text-brand-700"
            >
              <ImagePlus aria-hidden="true" className="h-6 w-6" />
              Add photo
            </button>
          </li>
        )}
      </ul>
      <input ref={inputRef} type="file" accept={ACCEPT} multiple className="sr-only" tabIndex={-1} onChange={handleFiles} />
      <p className="mt-1.5 text-xs text-ink-muted">Optional, up to {max}. Photos are private and only shared with providers who can see your request.</p>
      {error && <p className="mt-1 text-sm text-red-600">{error}</p>}
    </div>
  );
}
