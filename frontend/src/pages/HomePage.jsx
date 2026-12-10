import { Link, Navigate } from "react-router";
import Logo from "../components/Logo.jsx";
import FullPageLoader from "../components/FullPageLoader.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { homeForRole } from "../utils/roles.js";

export default function HomePage() {
  const { status, user } = useAuth();
  if (status === "loading") return <FullPageLoader />;
  if (status === "authenticated") return <Navigate to={homeForRole(user.role)} replace />;

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-5xl flex-col px-4 py-6 sm:px-6 lg:py-10">
      <header className="flex items-center justify-between gap-4">
        <Logo />
        <Link to="/login" className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold text-ink-secondary hover:bg-slate-100 hover:text-ink">
          Log in
        </Link>
      </header>

      <main className="flex flex-1 flex-col justify-center py-12">
        <h1 className="max-w-2xl text-3xl font-bold tracking-tight sm:text-5xl">Local services, on your terms.</h1>
        <p className="mt-4 max-w-prose text-base text-ink-secondary sm:text-lg">
          Describe your problem, receive offers from verified nearby providers, and choose the one that suits you.
        </p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <Link to="/register" className="inline-flex min-h-12 items-center justify-center rounded-lg bg-brand-600 px-6 text-sm font-semibold text-white hover:bg-brand-700">
            Get started
          </Link>
          <Link to="/register?as=provider" className="inline-flex min-h-12 items-center justify-center rounded-lg border border-line bg-white px-6 text-sm font-semibold hover:bg-slate-50">
            Register your business
          </Link>
        </div>
      </main>
    </div>
  );
}
