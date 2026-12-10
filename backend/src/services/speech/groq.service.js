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

// Language is auto-detected so English speech is transcribed correctly (forcing "ur" garbles it).
// Urdu that Whisper mis-detects as Hindi comes back in Devanagari; the Urdu rewrite step fixes that.
export async function transcribeAudio(buffer, { mimeType, filename }) {
  const form = new FormData();
  form.append("file", new Blob([buffer], { type: mimeType }), filename);
  form.append("model", env.GROQ_STT_MODEL);
  form.append("prompt", WHISPER_PROMPT);
  form.append("response_format", "json");
  form.append("temperature", "0");
  const data = await groqFetch("/audio/transcriptions", { method: "POST", body: form });
  return (data.text ?? "").trim();
}

async function chat(system, user, { json = false, maxTokens = 1500 } = {}) {
  const data = await groqFetch("/chat/completions", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: env.GROQ_LLM_MODEL,
      temperature: 0,
      max_tokens: maxTokens,
      // gpt-oss models reason before answering; keep it short for these simple rewrites.
      ...(env.GROQ_LLM_MODEL.startsWith("openai/gpt-oss") ? { reasoning_effort: "low", include_reasoning: false } : {}),
      ...(json ? { response_format: { type: "json_object" } } : {}),
      messages: [
        { role: "system", content: system },
        { role: "user", content: user },
      ],
    }),
  });
  return (data.choices?.[0]?.message?.content ?? "").trim();
}

const URDU_SCRIPT_INSTRUCTIONS = `You rewrite a customer's spoken description of a household or vehicle problem in Urdu script (اردو).
The input may be Urdu, English, Roman Urdu, Hindi script or a mix.
Rules:
- Output only Urdu script. Translate English sentences into natural, simple Urdu.
- Technical English words (AC, fridge, motor, wiring) are written in Urdu script, e.g. اے سی، فریج، موٹر، وائرنگ.
- Keep the meaning exactly. Do not summarise, explain, or add anything.
- Keep numbers as digits.
- Output only the rewritten text, nothing else.`;

export function rewriteInUrduScript(text) {
  return chat(URDU_SCRIPT_INSTRUCTIONS, text);
}

const VERSIONS_INSTRUCTIONS = `You prepare a customer's service request description for service providers in Pakistan.
The input may be Urdu script, Roman Urdu, English or a mix.
Return a JSON object with exactly two string fields:
- "urdu": the description in Urdu script only. Translate English into natural, simple Urdu. Write technical English words in Urdu script (اے سی، فریج، موٹر).
- "roman": the same description in Roman Urdu (Urdu written in English letters, as people in Pakistan type in chat). Translate English sentences into Roman Urdu, but keep technical English words (AC, fridge, motor, wiring) in normal English spelling.
Rules: keep the meaning exactly; do not summarise, explain or add anything; keep numbers as digits.`;

export async function describeInUrduAndRoman(text) {
  const raw = await chat(VERSIONS_INSTRUCTIONS, text, { json: true, maxTokens: 3000 });
  const parsed = JSON.parse(raw);
  return { urdu: String(parsed.urdu ?? "").trim(), roman: String(parsed.roman ?? "").trim() };
}
