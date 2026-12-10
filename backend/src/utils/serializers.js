// Shapes database rows into API responses. Never include passwordHash.
export function toPublicUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    role: user.role,
    status: user.status,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    createdAt: user.createdAt,
  };
}

export function toProviderProfile(profile) {
  if (!profile) return null;
  return {
    id: profile.id,
    businessName: profile.businessName,
    description: profile.description,
    businessPhone: profile.businessPhone,
    addressLine: profile.addressLine,
    city: profile.city,
    latitude: profile.latitude,
    longitude: profile.longitude,
    coverageRadiusKm: profile.coverageRadiusKm,
    isOnline: profile.isOnline,
    verificationStatus: profile.verificationStatus,
    verificationNote: profile.verificationNote,
    submittedAt: profile.submittedAt,
    verifiedAt: profile.verifiedAt,
  };
}
