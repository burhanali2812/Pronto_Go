import { useEffect, useId, useRef, useState } from "react";
import { Camera, CheckCircle2, RefreshCw } from "lucide-react";

const ACCEPT = "image/jpeg,image/png,image/webp";
const MAX_BYTES = 5 * 1024 * 1024;

// Shows a preview, validates type/size, and lets the user retake. Upload is done by the parent.
export default function ImageUpload({ label, hint, uploaded, uploading, progress, error, onSelect, disabled }) {
  const id = useId();
  const inputRef = useRef(null);
  const [preview, setPreview] = useState(null);
  const [localError, setLocalError] = useState("");

  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview]);

  function handleChange(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!ACCEPT.split(",").includes(file.type)) return setLocalError("Choose a JPG, PNG or WebP photo.");
    if (file.size > MAX_BYTES) return setLocalError("Photo must be 5 MB or smaller.");
    setLocalError("");
    setPreview(URL.createObjectURL(file));
    onSelect(file);
  }

  const shownError = localError || error;

  return (
    <div>
      <p className="mb-1.5 text-sm font-medium" id={`${id}-label`}>
        {label}
      </p>
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={disabled || uploading}
        aria-labelledby={`${id}-label`}
        className={`relative flex min-h-36 w-full flex-col items-center justify-center gap-2 overflow-hidden rounded-xl border-2 border-dashed p-4 text-center transition-colors disabled:cursor-not-allowed ${shownError ? "border-red-400 bg-red-50" : uploaded ? "border-emerald-300 bg-emerald-50" : "border-line bg-white hover:border-brand-600"}`}
      >
        {preview && <img src={preview} alt="" className="absolute inset-0 h-full w-full object-cover opacity-25" />}
        <span className="relative flex flex-col items-center gap-1">
          {uploading ? (
            <>
              <RefreshCw aria-hidden="true" className="h-7 w-7 animate-spin text-brand-600" />
              <span className="text-sm font-semibold">{progress < 100 ? `Uploading… ${progress}%` : "Reading document…"}</span>
            </>
          ) : uploaded ? (
            <>
              <CheckCircle2 aria-hidden="true" className="h-7 w-7 text-teal" />
              <span className="text-sm font-semibold">Uploaded</span>
              <span className="text-xs text-ink-secondary">Tap to replace</span>
            </>
          ) : (
            <>
              <Camera aria-hidden="true" className="h-7 w-7 text-brand-600" />
              <span className="text-sm font-semibold">Take or choose a photo</span>
              {hint && <span className="text-xs text-ink-secondary">{hint}</span>}
            </>
          )}
        </span>
      </button>
      <input ref={inputRef} type="file" accept={ACCEPT} className="sr-only" tabIndex={-1} onChange={handleChange} />
      {shownError && (
        <p role="alert" className="mt-1.5 text-sm text-red-600">
          {shownError}
        </p>
      )}
    </div>
  );
}
