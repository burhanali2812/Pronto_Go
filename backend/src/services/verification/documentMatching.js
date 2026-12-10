// Pure functions that compare OCR text with what the provider entered.
// Kept strict because a full match auto-approves the provider.

export const NAME_TOKEN_SIMILARITY = 0.8;
export const ADDRESS_TOKEN_SIMILARITY = 0.8;
export const ADDRESS_MIN_SCORE = 0.7;
export const ADDRESS_MIN_MATCHED = 2;
export const MIN_OCR_CONFIDENCE = 35;

const ADDRESS_STOPWORDS = new Set([
  "house", "h", "no", "number", "street", "st", "road", "rd", "lane", "sector", "block", "plot",
  "shop", "flat", "floor", "near", "opposite", "opp", "mohalla", "town", "city", "phase", "the",
  "and", "of", "pakistan", "district", "tehsil", "village", "p", "o", "post", "office",
]);

export function levenshtein(a, b) {
  if (a === b) return 0;
  const prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    let diag = prev[0];
    prev[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const temp = prev[j];
      prev[j] = Math.min(prev[j] + 1, prev[j - 1] + 1, diag + (a[i - 1] === b[j - 1] ? 0 : 1));
      diag = temp;
    }
  }
  return prev[b.length];
}

export function similarity(a, b) {
  if (!a.length && !b.length) return 1;
  return 1 - levenshtein(a, b) / Math.max(a.length, b.length);
}

// Folds common OCR letter confusions so they count as equal. Applied to both sides.
function foldOcrConfusions(token) {
  return /\d/.test(token) ? token : token.replace(/rn/g, "m").replace(/vv/g, "w");
}

function words(text) {
  return (text.toLowerCase().match(/[a-z0-9]+/g) ?? []).filter(Boolean).map(foldOcrConfusions);
}

function bestSimilarity(token, candidates) {
  let best = 0;
  for (const c of candidates) {
    const s = similarity(token, c);
    if (s > best) best = s;
    if (best === 1) break;
  }
  return best;
}

export function normalizeCnic(value) {
  const digits = String(value ?? "").replace(/\D/g, "");
  return digits.length === 13 ? digits : null;
}

// Finds CNIC-shaped numbers, tolerating common OCR confusions (O→0, I/l→1, S→5, B→8) and odd separators.
export function extractCnicNumbers(text) {
  const fixed = text
    .replace(/[Oo]/g, "0")
    .replace(/[Il|]/g, "1")
    .replace(/S/g, "5")
    .replace(/B/g, "8");
  const found = new Set();
  for (const m of fixed.matchAll(/(?<!\d)(\d{5})\s*[-–—.\s]?\s*(\d{7})\s*[-–—.\s]?\s*(\d)(?!\d)/g)) {
    found.add(`${m[1]}${m[2]}${m[3]}`);
  }
  return [...found];
}

export function checkCnicNumber(enteredCnic, ocrText) {
  const candidates = extractCnicNumbers(ocrText);
  if (candidates.length === 0) return { status: "UNREADABLE", detail: "No CNIC number found on the photo" };
  const match = candidates.includes(enteredCnic);
  return { status: match ? "MATCH" : "MISMATCH", detail: match ? "CNIC number matches" : "CNIC number on the photo does not match", extracted: candidates };
}

// Every word of the entered name must appear (fuzzily) on the card.
export function checkName(enteredName, ocrText) {
  const nameTokens = words(enteredName).filter((t) => t.length >= 2);
  const ocrTokens = words(ocrText);
  if (nameTokens.length === 0) return { status: "MISMATCH", detail: "Name is empty", score: 0 };
  if (ocrTokens.length === 0) return { status: "UNREADABLE", detail: "No text found on the photo", score: 0 };

  const scores = nameTokens.map((t) => bestSimilarity(t, ocrTokens));
  const matched = scores.filter((s) => s >= NAME_TOKEN_SIMILARITY).length;
  const score = matched / nameTokens.length;
  const ok = matched === nameTokens.length;
  return { status: ok ? "MATCH" : "MISMATCH", detail: ok ? "Name matches" : "Name on the photo does not match", score: Number(score.toFixed(2)) };
}

export function significantAddressTokens(address) {
  return [...new Set(words(address).filter((t) => !ADDRESS_STOPWORDS.has(t) && (t.length >= 2 || /\d/.test(t))))];
}

// Share of the shop address's meaningful words found on the bill. Numbers must match exactly.
export function checkAddress(shopAddress, ocrText) {
  const addressTokens = significantAddressTokens(shopAddress);
  const ocrTokens = words(ocrText);
  if (addressTokens.length < ADDRESS_MIN_MATCHED) {
    return { status: "MISMATCH", detail: "Shop address is too short to compare", score: 0 };
  }
  if (ocrTokens.length === 0) return { status: "UNREADABLE", detail: "No text found on the bill", score: 0 };

  const ocrSet = new Set(ocrTokens);
  let matched = 0;
  for (const token of addressTokens) {
    const ok = /^\d+$/.test(token) ? ocrSet.has(token) : bestSimilarity(token, ocrTokens) >= ADDRESS_TOKEN_SIMILARITY;
    if (ok) matched += 1;
  }
  const score = matched / addressTokens.length;
  const ok = matched >= ADDRESS_MIN_MATCHED && score >= ADDRESS_MIN_SCORE;
  return {
    status: ok ? "MATCH" : "MISMATCH",
    detail: ok ? "Bill address matches the shop address" : "Bill address does not match the shop address",
    score: Number(score.toFixed(2)),
  };
}

function unreadable(detail) {
  return { status: "UNREADABLE", detail };
}

// Runs all checks. Low-confidence OCR is treated as unreadable rather than a mismatch.
export function runVerificationChecks({ cnicName, cnicNumber, shopAddress, cnicDoc, billDoc }) {
  const cnicReadable = cnicDoc.ocrText && (cnicDoc.ocrConfidence ?? 0) >= MIN_OCR_CONFIDENCE;
  const billReadable = billDoc.ocrText && (billDoc.ocrConfidence ?? 0) >= MIN_OCR_CONFIDENCE;

  const checks = {
    cnicNumber: cnicReadable ? checkCnicNumber(cnicNumber, cnicDoc.ocrText) : unreadable("CNIC photo is not clear enough to read"),
    name: cnicReadable ? checkName(cnicName, cnicDoc.ocrText) : unreadable("CNIC photo is not clear enough to read"),
    address: billReadable ? checkAddress(shopAddress, billDoc.ocrText) : unreadable("Bill photo is not clear enough to read"),
  };
  const allMatch = Object.values(checks).every((c) => c.status === "MATCH");
  return { checks, allMatch };
}
