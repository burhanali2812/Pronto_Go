export const ROLE_HOME = {
  CUSTOMER: "/app",
  PROVIDER: "/provider",
  WORKER: "/worker",
  ADMIN: "/admin",
};

export function homeForRole(role) {
  return ROLE_HOME[role] || "/";
}
