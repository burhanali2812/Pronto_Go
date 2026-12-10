import { Link, Outlet } from "react-router";
import Logo from "../components/Logo.jsx";

export default function AuthLayout() {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="mx-auto w-full max-w-md px-4 pt-6 sm:pt-10">
        <Link to="/" aria-label="ProntoGo home">
          <Logo />
        </Link>
      </header>
      <main className="mx-auto w-full max-w-md flex-1 px-4 py-6 sm:py-8">
        <Outlet />
      </main>
    </div>
  );
}
