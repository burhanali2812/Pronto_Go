import { createBrowserRouter, Outlet } from "react-router";
import { AuthProvider } from "./context/AuthContext.jsx";
import ProtectedRoute, { GuestOnlyRoute } from "./components/ProtectedRoute.jsx";
import AppShell from "./layouts/AppShell.jsx";
import AuthLayout from "./layouts/AuthLayout.jsx";
import HomePage from "./pages/HomePage.jsx";
import LoginPage from "./pages/auth/LoginPage.jsx";
import RegisterPage from "./pages/auth/RegisterPage.jsx";
import ProfilePage from "./pages/ProfilePage.jsx";
import NotificationsPage from "./pages/NotificationsPage.jsx";
import CustomerHomePage from "./pages/customer/CustomerHomePage.jsx";
import NewRequestPage from "./pages/customer/request/NewRequestPage.jsx";
import RequestsPage from "./pages/customer/RequestsPage.jsx";
import RequestDetailPage from "./pages/customer/RequestDetailPage.jsx";
import ShopsPage from "./pages/customer/shops/ShopsPage.jsx";
import ShopDetailPage from "./pages/customer/shops/ShopDetailPage.jsx";
import MyShopPage from "./pages/provider/shop/MyShopPage.jsx";
import ProviderHomePage from "./pages/provider/ProviderHomePage.jsx";
import ProviderSetupPage from "./pages/provider/setup/ProviderSetupPage.jsx";
import WorkersPage from "./pages/provider/workers/WorkersPage.jsx";
import IncomingRequestsPage from "./pages/provider/requests/IncomingRequestsPage.jsx";
import IncomingRequestDetailPage from "./pages/provider/requests/IncomingRequestDetailPage.jsx";
import AddWorkerPage from "./pages/provider/workers/AddWorkerPage.jsx";
import WorkerDetailPage from "./pages/provider/workers/WorkerDetailPage.jsx";
import WorkerHomePage from "./pages/worker/WorkerHomePage.jsx";
import WorkerJobPage from "./pages/worker/WorkerJobPage.jsx";
import WorkerPastJobsPage from "./pages/worker/WorkerPastJobsPage.jsx";
import ProviderJobsPage from "./pages/provider/jobs/ProviderJobsPage.jsx";
import ProviderJobDetailPage from "./pages/provider/jobs/ProviderJobDetailPage.jsx";
import AdminHomePage from "./pages/admin/AdminHomePage.jsx";
import AdminProvidersPage from "./pages/admin/AdminProvidersPage.jsx";
import AdminProviderDetailPage from "./pages/admin/AdminProviderDetailPage.jsx";
import NotFoundPage from "./pages/NotFoundPage.jsx";

function Root() {
  return (
    <AuthProvider>
      <Outlet />
    </AuthProvider>
  );
}

export const router = createBrowserRouter([
  {
    element: <Root />,
    children: [
      { path: "/", element: <HomePage /> },
      {
        element: <GuestOnlyRoute />,
        children: [
          {
            element: <AuthLayout />,
            children: [
              { path: "/login", element: <LoginPage /> },
              { path: "/register", element: <RegisterPage /> },
            ],
          },
        ],
      },
      {
        element: <ProtectedRoute />,
        children: [
          {
            element: <AppShell />,
            children: [
              { path: "/profile", element: <ProfilePage /> },
              { path: "/notifications", element: <NotificationsPage /> },
              {
                element: <ProtectedRoute roles={["CUSTOMER"]} />,
                children: [
                  { path: "/app", element: <CustomerHomePage /> },
                  { path: "/app/request/new", element: <NewRequestPage /> },
                  { path: "/app/requests", element: <RequestsPage /> },
                  { path: "/app/requests/:id", element: <RequestDetailPage /> },
                  { path: "/app/shops", element: <ShopsPage /> },
                  { path: "/app/shops/:id", element: <ShopDetailPage /> },
                ],
              },
              {
                element: <ProtectedRoute roles={["PROVIDER"]} />,
                children: [
                  { path: "/provider", element: <ProviderHomePage /> },
                  { path: "/provider/setup", element: <ProviderSetupPage /> },
                  { path: "/provider/requests", element: <IncomingRequestsPage /> },
                  { path: "/provider/requests/:id", element: <IncomingRequestDetailPage /> },
                  { path: "/provider/jobs", element: <ProviderJobsPage /> },
                  { path: "/provider/shop", element: <MyShopPage /> },
                  { path: "/provider/jobs/:id", element: <ProviderJobDetailPage /> },
                  { path: "/provider/workers", element: <WorkersPage /> },
                  { path: "/provider/workers/new", element: <AddWorkerPage /> },
                  { path: "/provider/workers/:id", element: <WorkerDetailPage /> },
                ],
              },
              {
                element: <ProtectedRoute roles={["WORKER"]} />,
                children: [
                  { path: "/worker", element: <WorkerHomePage /> },
                  { path: "/worker/jobs/past", element: <WorkerPastJobsPage /> },
                  { path: "/worker/jobs/:id", element: <WorkerJobPage /> },
                ],
              },
              {
                element: <ProtectedRoute roles={["ADMIN"]} />,
                children: [
                  { path: "/admin", element: <AdminHomePage /> },
                  { path: "/admin/providers", element: <AdminProvidersPage /> },
                  { path: "/admin/providers/:id", element: <AdminProviderDetailPage /> },
                ],
              },
            ],
          },
        ],
      },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
]);
