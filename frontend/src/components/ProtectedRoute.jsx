import { Navigate, Outlet, useLocation } from "react-router";
import { useAuth } from "../context/AuthContext.jsx";
import { homeForRole } from "../utils/roles.js";
import FullPageLoader from "./FullPageLoader.jsx";

// Frontend guard is for navigation only; the backend enforces every permission.
export default function ProtectedRoute({ roles }) {
  const { status, user } = useAuth();
  const location = useLocation();

  if (status === "loading") return <FullPageLoader />;
  if (status === "guest") return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (roles && !roles.includes(user.role)) return <Navigate to={homeForRole(user.role)} replace />;
  return <Outlet />;
}

// For login/register pages: signed-in users go to their home.
export function GuestOnlyRoute() {
  const { status, user } = useAuth();
  if (status === "loading") return <FullPageLoader />;
  if (status === "authenticated") return <Navigate to={homeForRole(user.role)} replace />;
  return <Outlet />;
}
