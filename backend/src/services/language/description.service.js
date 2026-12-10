// Urdu-script and Roman Urdu versions of a request description (decision 2026-12-10:
// providers choose which one they read). Generated once at submit; failure never blocks a request.
import { describeInUrduAndRoman, isConfigured } from "../speech/groq.service.js";
import { hasUrduScript, isUrduScriptOnly } from "../speech/speech.service.js";

const isLatinOnly = (text) => !hasUrduScript(text) && !/[ऀ-ॿ]/.test(text);

export async function buildDescriptionVersions(description) {
  const fallback = {
    descriptionUrdu: isUrduScriptOnly(description) ? description : null,
    descriptionRoman: null,
  };
  if (!isConfigured()) return fallback;

  try {
    const { urdu, roman } = await describeInUrduAndRoman(description);
    return {
      descriptionUrdu: fallback.descriptionUrdu ?? (urdu && hasUrduScript(urdu) ? urdu.slice(0, 4000) : null),
      descriptionRoman: roman && isLatinOnly(roman) ? roman.slice(0, 4000) : null,
    };
  } catch (error) {
    console.error("Description conversion failed:", error.message);
    return fallback;
  }
}

// Picks the provider's preferred version, falling back to the original text.
export function descriptionFor(request, language) {
  const preferred = language === "URDU" ? request.descriptionUrdu : request.descriptionRoman;
  return preferred || request.description;
}
