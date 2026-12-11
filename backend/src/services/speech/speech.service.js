// Voice → editable Urdu-script text plus a Roman Urdu copy for the customer to read (decisions 2026-12-10 and
// 2026-12-12: customers may speak English or Urdu; the description is written in Urdu script and the Roman Urdu
// version is shown with it). Audio is processed in memory and never stored.
import { describeInUrduAndRoman, isConfigured, rewriteInUrduScript, transcribeAudio } from "./groq.service.js";
import { httpError } from "../../utils/httpError.js";

const URDU_SCRIPT = /[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/;
const LATIN_OR_DEVANAGARI = /[A-Za-z\u0900-\u097F]/;

export function isVoiceEnabled() {
  return isConfigured();
}

export function hasUrduScript(text) {
  return URDU_SCRIPT.test(text);
}

// Text is "pure" Urdu script when it has Urdu letters and no Latin/Devanagari letters.
export function isUrduScriptOnly(text) {
  return hasUrduScript(text) && !LATIN_OR_DEVANAGARI.test(text);
}

export async function transcribeToUrdu(buffer, { mimeType, filename }) {
  if (!isConfigured()) throw httpError(503, "Voice input is not available right now. Please type your problem instead.");

  let original;
  try {
    original = await transcribeAudio(buffer, { mimeType, filename });
  } catch (error) {
    console.error("Speech transcription failed:", error.message);
    throw httpError(502, "We could not process your voice right now. Please try again or type instead.");
  }

  if (!original || original.replace(/[\s.،۔]/g, "").length < 2) {
    throw httpError(422, "We could not hear anything. Please speak a little louder and try again.");
  }

  const alreadyUrdu = isUrduScriptOnly(original);

  // One call gives both versions. Speech that is already in Urdu script is kept exactly as heard.
  try {
    const { urdu, roman } = await describeInUrduAndRoman(original);
    const text = alreadyUrdu ? original : urdu;
    if (!text || !isUrduScriptOnly(text)) throw new Error("Did not return Urdu script");
    return { text, roman: roman || "", originalText: original, converted: !alreadyUrdu };
  } catch (error) {
    console.error("Urdu + Roman Urdu rewrite failed:", error.message);
  }

  // Fallback: Urdu script only (no Roman Urdu copy).
  if (alreadyUrdu) return { text: original, roman: "", originalText: original, converted: false };
  try {
    const urdu = await rewriteInUrduScript(original);
    if (!urdu || !isUrduScriptOnly(urdu)) throw new Error("Rewrite did not return Urdu script");
    return { text: urdu, roman: "", originalText: original, converted: true };
  } catch (error) {
    console.error("Urdu rewrite failed:", error.message);
    // Still give the customer something they can edit rather than losing their words.
    return { text: original, roman: "", originalText: original, converted: false };
  }
}
