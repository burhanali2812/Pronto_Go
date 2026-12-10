import { ClipboardList } from "lucide-react";
import { useAuth } from "../../context/AuthContext.jsx";

// Deliberately simple: large text, one clear message, no menus.
export default function WorkerHomePage() {
  const { user, worker } = useAuth();

  return (
    <div className="mx-auto max-w-lg space-y-5">
      <div>
        <h1 className="text-2xl font-bold">Hello, {user.fullName.split(" ")[0]}</h1>
        {worker?.provider && <p className="mt-1 text-lg text-ink-secondary">You work with {worker.provider.businessName}</p>}
      </div>

      <section className="rounded-2xl border border-line bg-white p-6 text-center">
        <ClipboardList aria-hidden="true" className="mx-auto h-12 w-12 text-brand-600" />
        <h2 className="mt-3 text-xl font-semibold">No jobs right now</h2>
        <p className="mt-2 text-base text-ink-secondary">When your provider gives you a job, it will appear here.</p>
      </section>
    </div>
  );
}
