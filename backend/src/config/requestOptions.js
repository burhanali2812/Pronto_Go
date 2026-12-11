// Product settings for customer requests. Kept in one place so they are easy to change.
export const REQUEST_OPTIONS = {
  radiusOptionsKm: [3, 5, 10, 15, 20],
  defaultRadiusKm: 5,
  // Provider response window (minutes). Minimum 5 is a business rule.
  responseWindowOptions: [5, 10, 15, 20, 30],
  defaultResponseWindow: 10,
  maxImages: 5,
  maxPendingImages: 10,
  descriptionMin: 10,
  descriptionMax: 2000,
  scheduleMinLeadMinutes: 30,
  scheduleMaxDays: 14,
  maxOpenRequests: 3,
  // Services in one request (decision 2026-12-12); 2+ only when a provider offers them together.
  maxServicesPerRequest: 3,
  orphanImageMaxAgeHours: 24,
};
