import { useCallback, useEffect, useState } from "react";
import { useAuth } from "../../context/AuthContext.jsx";
import { fetchCategories } from "../../services/auth.service.js";
import { getErrorMessage } from "../../services/api.js";
import CategoryIcon from "../../components/CategoryIcon.jsx";
import Alert from "../../components/ui/Alert.jsx";
import Button from "../../components/ui/Button.jsx";
import Spinner from "../../components/ui/Spinner.jsx";

export default function CustomerHomePage() {
  const { user } = useAuth();
  const [state, setState] = useState({ status: "loading", categories: [], error: "" });

  const load = useCallback(async () => {
    setState((s) => ({ ...s, status: "loading", error: "" }));
    try {
      setState({ status: "ready", categories: await fetchCategories(), error: "" });
    } catch (error) {
      setState({ status: "error", categories: [], error: getErrorMessage(error) });
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Hi, {user.fullName.split(" ")[0]}</h1>
        <p className="mt-1 text-ink-secondary">These are the services available on ProntoGo.</p>
      </div>

      <Alert type="info">Creating service requests is coming in the next update.</Alert>

      <section aria-labelledby="categories-heading">
        <h2 id="categories-heading" className="mb-3 text-lg font-semibold">
          Service categories
        </h2>

        {state.status === "loading" && (
          <div className="py-10 text-center text-brand-600">
            <Spinner label="Loading categories…" />
          </div>
        )}

        {state.status === "error" && (
          <div className="space-y-3">
            <Alert type="error">{state.error}</Alert>
            <Button variant="secondary" onClick={load}>
              Try again
            </Button>
          </div>
        )}

        {state.status === "ready" && state.categories.length === 0 && (
          <p className="py-10 text-center text-ink-muted">No service categories are available yet.</p>
        )}

        {state.status === "ready" && state.categories.length > 0 && (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {state.categories.map((c) => (
              <li key={c.id} className="flex min-w-0 items-center gap-3 rounded-xl border border-line bg-white p-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-600">
                  <CategoryIcon name={c.icon} />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-semibold">{c.name}</span>
                  {c.description && <span className="block truncate text-xs text-ink-muted">{c.description}</span>}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
