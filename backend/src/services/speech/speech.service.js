// Voice → editable Roman Urdu text. Audio is processed in memory and never stored.
import { isConfigured, transcribeAudio, transliterateToRomanUrdu } from "./groq.service.js";
import { httpError } from "../../utils/httpError.js";

const NON_LATIN_SCRIPT = /[؀-ۿݐ-ݿﭐ-﷿ﹰ-﻿ऀ-ॿ]/;

export function isVoiceEnabled() {
  return isConfigured();
}

export function needsTransliteration(text) {
  return NON_LATIN_SCRIPT.test(text);
}

export async function transcribeToRomanUrdu(buffer, { mimeType, filename }) {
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

  if (!needsTransliteration(original)) return { text: original, originalText: original, transliterated: false };

  try {
    const roman = await transliterateToRomanUrdu(original);
    if (!roman || needsTransliteration(roman)) throw new Error("Transliteration returned non-Latin text");
    return { text: roman, originalText: original, transliterated: true };
  } catch (error) {
    console.error("Transliteration failed:", error.message);
    // Still give the customer something they can edit rather than losing their words.
    return { text: original, originalText: original, transliterated: false };
  }
}
