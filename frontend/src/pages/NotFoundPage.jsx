import { Link } from "react-router";
import Logo from "../components/Logo.jsx";

export default function NotFoundPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 px-4 text-center">
      <Logo />
      <h1 className="text-2xl font-bold">Page not found</h1>
      <p className="text-ink-secondary">The page you are looking for does not exist.</p>
      <Link
        to="/"
        className="min-h-11 rounded-lg bg-brand-600 px-5 py-3 text-sm font-semibold text-white hover:bg-brand-700"
      >
        Go to home
      </Link>
    </main>
  );
}
