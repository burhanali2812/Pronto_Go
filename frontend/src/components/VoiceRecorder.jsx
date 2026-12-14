import { useEffect, useRef, useState } from "react";
import { Loader2, Mic, Square } from "lucide-react";
import { transcribeVoice } from "../services/request.service.js";
import { getErrorMessage } from "../services/api.js";

const MAX_SECONDS = 120;
const MIME_CANDIDATES = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];

function pickMimeType() {
  if (typeof MediaRecorder === "undefined") return null;
  return MIME_CANDIDATES.find((t) => MediaRecorder.isTypeSupported?.(t)) ?? "";
}

// States: idle → requesting → recording → processing → idle (text handed to parent) | error.
// Never submits anything: the parent puts the text in an editable field for the customer to check.
export default function VoiceRecorder({ onTranscript }) {
  const [state, setState] = useState("idle");
  const [error, setError] = useState("");
  const [seconds, setSeconds] = useState(0);
  const recorderRef = useRef(null);
  const streamRef = useRef(null);
  const timerRef = useRef(null);

  const supported = typeof navigator !== "undefined" && navigator.mediaDevices?.getUserMedia && pickMimeType() !== null;

  useEffect(() => () => stopTracks(), []);

  function stopTracks() {
    clearInterval(timerRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }

  async function start() {
    setError("");
    setState("requesting");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const mimeType = pickMimeType();
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      const chunks = [];
      recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      recorder.onstop = async () => {
        stopTracks();
        const blob = new Blob(chunks, { type: (recorder.mimeType || mimeType || "audio/webm").split(";")[0] });
        if (blob.size < 1000) {
          setState("error");
          setError("The recording was too short. Hold on a moment longer and try again.");
          return;
        }
        setState("processing");
        try {
          const result = await transcribeVoice(blob);
          onTranscript(result.text, result.roman || "");
          setState("idle");
        } catch (e) {
          setState("error");
          setError(getErrorMessage(e));
        }
      };
      recorderRef.current = recorder;
      recorder.start();
      setSeconds(0);
      setState("recording");
      timerRef.current = setInterval(() => {
        setSeconds((s) => {
          if (s + 1 >= MAX_SECONDS) recorder.state === "recording" && recorder.stop();
          return s + 1;
        });
      }, 1000);
    } catch (e) {
      stopTracks();
      setState("error");
      setError(
        e?.name === "NotAllowedError"
          ? "Microphone permission was denied. Allow it in your browser settings, or type instead."
          : e?.name === "NotFoundError"
            ? "No microphone was found. Please type your problem instead."
            : "Could not start recording. Please type your problem instead.",
      );
    }
  }

  function stop() {
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
  }

  if (!supported) {
    return <p className="text-xs text-ink-muted">Voice input is not supported in this browser. Please type instead.</p>;
  }

  const mmss = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

  return (
    <div className="space-y-2">
      {state === "recording" ? (
        <button type="button" onClick={stop} className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-red-600 px-5 text-sm font-semibold text-white sm:w-auto">
          <Square aria-hidden="true" className="h-4 w-4 fill-current" />
          Stop recording ({mmss})
          <span className="sr-only">Recording in progress</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={start}
          disabled={state === "requesting" || state === "processing"}
          className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full border border-brand-400 bg-surface px-5 text-sm font-semibold text-brand-700 hover:bg-brand-50 disabled:opacity-60 sm:w-auto"
        >
          {state === "processing" ? <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" /> : <Mic aria-hidden="true" className="h-4 w-4" />}
          {state === "requesting" ? "Allow microphone…" : state === "processing" ? "Turning your voice into text…" : state === "error" ? "Try recording again" : "Speak instead (Urdu or English)"}
        </button>
      )}
      <div aria-live="polite">
        {state === "recording" && <p className="text-xs text-ink-secondary">Speak naturally. Tap stop when you finish (max 2 minutes).</p>}
        {error && <p className="text-sm text-red-600">{error}</p>}
      </div>
    </div>
  );
}
