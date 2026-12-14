import { useEffect, useId, useRef, useState } from "react";
import { Camera, CheckCircle2, RefreshCw } from "lucide-react";
import { MAX_ORIGINAL_BYTES } from "../../utils/compressImage.js";
import RequiredMark from "./RequiredMark.jsx";

const ACCEPT = "image/jpeg,image/png,image/webp";

// After the upload finishes the server is still working (e.g. reading a document). Cycle through
// what is happening and show the seconds passed, so the wait never looks frozen.
function ProcessingStatus({ steps, hint }) {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, []);
  const step = steps[Math.min(Math.floor(seconds / 3), steps.length - 1)];
  return (
    <>
      <span className="text-sm font-semibold" aria-live="polite">{step}</span>
      <span className="text-xs text-ink-secondary">{seconds}s · {hint}</span>
      <span aria-hidden="true" className="mt-1 h-1.5 w-40 overflow-hidden rounded-full bg-line">
        <span className="block h-full rounded-full bg-brand-600 transition-[width] duration-1000" style={{ width: `${Math.min(95, 10 + seconds * 5)}%` }} />
      </span>
    </>
  );
}

// Shows a preview, validates type/size, and lets the user retake. Upload is done by the parent.
// `reading`: uploaded, and the server is still reading the text in the background.
export default function ImageUpload({
  label,
  hint,
  uploaded,
  reading = false,
  uploading,
  progress,
  error,
  onSelect,
  disabled,
  processingSteps = ["Processing…"],
  processingHint = "usually a few seconds",
  required = false,
}) {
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
    if (file.size > MAX_ORIGINAL_BYTES) return setLocalError("Photo must be 20 MB or smaller.");
    setLocalError("");
    setPreview(URL.createObjectURL(file));
    onSelect(file);
  }

  const shownError = localError || error;

  return (
    <div>
      <p className="mb-1.5 text-sm font-medium" id={`${id}-label`}>
        {label}
        {required && <RequiredMark />}
      </p>
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={disabled || uploading}
        aria-labelledby={`${id}-label`}
        className={`relative flex min-h-36 w-full flex-col items-center justify-center gap-2 overflow-hidden rounded-3xl border-2 border-dashed p-4 text-center transition-colors disabled:cursor-not-allowed ${shownError ? "border-red-400 bg-red-50" : uploaded ? "border-sky/30 bg-sky-50" : "border-line bg-surface hover:border-brand-600"}`}
      >
        {preview && <img src={preview} alt="" className="absolute inset-0 h-full w-full object-cover opacity-25" />}
        <span className="relative flex flex-col items-center gap-1">
          {uploading ? (
            <>
              <RefreshCw aria-hidden="true" className="h-7 w-7 animate-spin text-brand-600" />
              {progress < 100 ? <span className="text-sm font-semibold">Uploading… {progress}%</span> : <ProcessingStatus steps={processingSteps} hint={processingHint} />}
            </>
          ) : uploaded ? (
            <>
              <CheckCircle2 aria-hidden="true" className="h-7 w-7 text-teal" />
              <span className="text-sm font-semibold">Uploaded</span>
              {reading ? (
                <span className="inline-flex items-center gap-1.5 text-xs text-ink-secondary" aria-live="polite">
                  <RefreshCw aria-hidden="true" className="h-3.5 w-3.5 animate-spin text-brand-600" /> Reading the text in the background…
                </span>
              ) : (
                <span className="text-xs text-ink-secondary">Tap to replace</span>
              )}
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
