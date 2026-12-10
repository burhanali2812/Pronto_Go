// Groq (OpenAI-compatible) speech-to-text and transliteration. All Groq calls live here.
import { env } from "../../config/env.js";

const BASE_URL = "https://api.groq.com/openai/v1";
const TIMEOUT_MS = 30000;

// Helps Whisper keep common technical words as customers say them.
const WHISPER_PROMPT = "AC, fridge, motor, wiring, switch, geyser, pipe, leak, bike, engine, battery, inverter, solar, plumber, electrician.";

export function isConfigured() {
  return Boolean(env.GROQ_API_KEY);
}

async function groqFetch(path, init) {
  const res = await fetch(`${BASE_URL}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${env.GROQ_API_KEY}`, ...(init.headers ?? {}) },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    const error = new Error(`Groq ${path} failed with ${res.status}: ${body.slice(0, 300)}`);
    error.upstreamStatus = res.status;
    throw error;
  }
  return res.json();
}

// Urdu is forced because Whisper often mis-detects spoken Urdu as Hindi.
export async function transcribeAudio(buffer, { mimeType, filename }) {
  const form = new FormData();
  form.append("file", new Blob([buffer], { type: mimeType }), filename);
  form.append("model", env.GROQ_STT_MODEL);
  form.append("language", "ur");
  form.append("prompt", WHISPER_PROMPT);
  form.append("response_format", "json");
  form.append("temperature", "0");
  const data = await groqFetch("/audio/transcriptions", { method: "POST", body: form });
  return (data.text ?? "").trim();
}

const TRANSLITERATE_INSTRUCTIONS = `You convert Urdu (or Hindi) script into Roman Urdu: Urdu written in English letters, the way people in Pakistan type in chat messages.
Rules:
- Do not translate into English. Do not summarise. Do not add, remove or explain anything.
- Keep English words that the speaker used (e.g. AC, fridge, motor, wiring, switch, cooling) in normal English spelling.
- Keep numbers as digits.
- Output only the converted text, nothing else.`;

export async function transliterateToRomanUrdu(text) {
  const data = await groqFetch("/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: env.GROQ_LLM_MODEL,
      temperature: 0,
      max_tokens: 1024,
      messages: [
        { role: "system", content: TRANSLITERATE_INSTRUCTIONS },
        { role: "user", content: text },
      ],
    }),
  });
  return (data.choices?.[0]?.message?.content ?? "").trim();
}
