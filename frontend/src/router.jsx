import { Suspense } from "react";
import { createBrowserRouter, Outlet } from "react-router";
import {
  ProfilePage,
  NotificationsPage,
  CustomerHomePage,
  NewRequestPage,
  RequestsPage,
  RequestDetailPage,
  ShopsPage,
  ShopDetailPage,
  MyShopPage,
  ProviderHomePage,
  ProviderSetupPage,
  WorkersPage,
  IncomingRequestsPage,
  IncomingRequestDetailPage,
  AddWorkerPage,
  WorkerDetailPage,
  WorkerHomePage,
  WorkerJobPage,
  WorkerPastJobsPage,
  ProviderJobsPage,
  ProviderJobDetailPage,
  AdminHomePage,
  AdminProvidersPage,
  AdminProviderDetailPage,
  AdminPenaltiesPage,
  AdminReportsPage,
  AdminReportDetailPage,
  PenaltiesPage,
  NotFoundPage,
} from "./pages/lazyPages.js";
import PageSkeleton from "./components/ui/PageSkeleton.jsx";
import { AuthProvider } from "./context/AuthContext.jsx";
import ProtectedRoute, { GuestOnlyRoute } from "./components/ProtectedRoute.jsx";
import AppShell from "./layouts/AppShell.jsx";
import AuthLayout from "./layouts/AuthLayout.jsx";
import HomePage from "./pages/HomePage.jsx";
import LoginPage from "./pages/auth/LoginPage.jsx";
import RegisterPage from "./pages/auth/RegisterPage.jsx";


function Root() {
  return (
    <AuthProvider>
      <Suspense fallback={<PageSkeleton standalone />}>
        <Outlet />
      </Suspense>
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
                  { path: "/provider/penalties", element: <PenaltiesPage /> },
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
                  { path: "/admin/penalties", element: <AdminPenaltiesPage /> },
                  { path: "/admin/reports", element: <AdminReportsPage /> },
                  { path: "/admin/reports/:id", element: <AdminReportDetailPage /> },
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
