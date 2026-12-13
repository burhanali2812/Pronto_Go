import { lazyPage } from "../utils/lazyPage.js";

// Pages load on demand so the first visit downloads only what it needs.
export const ProfilePage = lazyPage(() => import("./ProfilePage.jsx"));
export const NotificationsPage = lazyPage(() => import("./NotificationsPage.jsx"));
export const CustomerHomePage = lazyPage(() => import("./customer/CustomerHomePage.jsx"));
export const NewRequestPage = lazyPage(() => import("./customer/request/NewRequestPage.jsx"));
export const RequestsPage = lazyPage(() => import("./customer/RequestsPage.jsx"));
export const RequestDetailPage = lazyPage(() => import("./customer/RequestDetailPage.jsx"));
export const ShopsPage = lazyPage(() => import("./customer/shops/ShopsPage.jsx"));
export const ShopDetailPage = lazyPage(() => import("./customer/shops/ShopDetailPage.jsx"));
export const MyShopPage = lazyPage(() => import("./provider/shop/MyShopPage.jsx"));
export const ProviderHomePage = lazyPage(() => import("./provider/ProviderHomePage.jsx"));
export const ProviderSetupPage = lazyPage(() => import("./provider/setup/ProviderSetupPage.jsx"));
export const WorkersPage = lazyPage(() => import("./provider/workers/WorkersPage.jsx"));
export const IncomingRequestsPage = lazyPage(() => import("./provider/requests/IncomingRequestsPage.jsx"));
export const IncomingRequestDetailPage = lazyPage(() => import("./provider/requests/IncomingRequestDetailPage.jsx"));
export const AddWorkerPage = lazyPage(() => import("./provider/workers/AddWorkerPage.jsx"));
export const WorkerDetailPage = lazyPage(() => import("./provider/workers/WorkerDetailPage.jsx"));
export const WorkerHomePage = lazyPage(() => import("./worker/WorkerHomePage.jsx"));
export const WorkerJobPage = lazyPage(() => import("./worker/WorkerJobPage.jsx"));
export const WorkerPastJobsPage = lazyPage(() => import("./worker/WorkerPastJobsPage.jsx"));
export const ProviderJobsPage = lazyPage(() => import("./provider/jobs/ProviderJobsPage.jsx"));
export const ProviderJobDetailPage = lazyPage(() => import("./provider/jobs/ProviderJobDetailPage.jsx"));
export const AdminHomePage = lazyPage(() => import("./admin/AdminHomePage.jsx"));
export const AdminProvidersPage = lazyPage(() => import("./admin/AdminProvidersPage.jsx"));
export const AdminProviderDetailPage = lazyPage(() => import("./admin/AdminProviderDetailPage.jsx"));
export const AdminPenaltiesPage = lazyPage(() => import("./admin/AdminPenaltiesPage.jsx"));
export const AdminReportsPage = lazyPage(() => import("./admin/AdminReportsPage.jsx"));
export const AdminReportDetailPage = lazyPage(() => import("./admin/AdminReportDetailPage.jsx"));
export const PenaltiesPage = lazyPage(() => import("./provider/PenaltiesPage.jsx"));
export const NotFoundPage = lazyPage(() => import("./NotFoundPage.jsx"));

// Used by the app shell to fetch the pages a user is most likely to open next.
export const PRELOAD = {
  "/app": CustomerHomePage,
  "/app/request/new": NewRequestPage,
  "/app/requests": RequestsPage,
  "/app/shops": ShopsPage,
  "/notifications": NotificationsPage,
  "/profile": ProfilePage,
  "/provider": ProviderHomePage,
  "/provider/requests": IncomingRequestsPage,
  "/provider/jobs": ProviderJobsPage,
  "/provider/workers": WorkersPage,
  "/provider/shop": MyShopPage,
  "/provider/setup": ProviderSetupPage,
  "/worker": WorkerHomePage,
  "/worker/jobs/past": WorkerPastJobsPage,
  "/admin": AdminHomePage,
  "/admin/providers": AdminProvidersPage,
  "/admin/penalties": AdminPenaltiesPage,
  "/admin/reports": AdminReportsPage,
  "/provider/penalties": PenaltiesPage,
};
