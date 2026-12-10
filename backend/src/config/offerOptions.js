// Offer and worker-reservation settings (CLAUDE.md §10.6–10.8; decisions 2026-12-10).
export const OFFER_OPTIONS = Object.freeze({
  preparationMinutes: 3, // worker hold while the provider fills in the offer
  decisionSeconds: 59, // customer decision timer per offer
  priceMin: 100, // PKR
  priceMax: 1_000_000,
  arrivalOptions: Object.freeze([15, 30, 45, 60, 90, 120]), // quick choices; any value in range may be typed
  arrivalMin: 5,
  arrivalMax: 240,
  noteMax: 300,
  inspectionFeeMax: 100_000, // PKR; 0 = free inspection
});
