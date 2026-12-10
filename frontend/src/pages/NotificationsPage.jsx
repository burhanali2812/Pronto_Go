import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { BellRing, CheckCheck } from "lucide-react";
import { useNotifications } from "../context/NotificationsContext.jsx";
import { enablePush, pushSupport } from "../services/firebase.js";
import Card from "../components/ui/Card.jsx";
import Button from "../components/ui/Button.jsx";
import Alert from "../components/ui/Alert.jsx";
import Spinner from "../components/ui/Spinner.jsx";

const timeAgo = (d) => {
  const s = Math.round((Date.now() - new Date(d).getTime()) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} hr ago`;
  return new Date(d).toLocaleDateString(undefined, { dateStyle: "medium" });
};

// Explains the benefit first; the browser permission prompt appears only after the tap.
function PushCard() {
  const [state, setState] = useState(null); // unsupported | default | granted | denied
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    pushSupport().then(setState);
  }, []);

  async function enable() {
    setBusy(true);
    setError("");
    try {
      setState(await enablePush());
    } catch {
      setError("Could not turn on notifications. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (!state || state === "granted") return state === "granted" ? <p className="text-sm text-teal">Phone and browser alerts are on for this device.</p> : null;
  if (state === "unsupported") return <p className="text-sm text-ink-muted">This browser cannot show alerts when ProntoGo is closed. You will still see everything here.</p>;
  if (state === "denied") {
    return (
      <Alert type="info" title="Alerts are blocked">
        You blocked notifications for this site. To get alerts, allow notifications in your browser's site settings. You will still see everything here.
      </Alert>
    );
  }
  return (
    <Card>
      <div className="flex items-start gap-3">
        <BellRing aria-hidden="true" className="h-6 w-6 shrink-0 text-brand-600" />
        <div className="min-w-0">
          <h2 className="font-semibold">Get alerts when the app is closed</h2>
          <p className="mt-1 text-sm text-ink-secondary">Know right away about new offers, requests, job steps and price changes, even when ProntoGo is not open.</p>
        </div>
      </div>
      <Alert type="error" className="mt-3">{error}</Alert>
      <Button onClick={enable} loading={busy} className="mt-4 w-full sm:w-auto">
        Turn on alerts
      </Button>
    </Card>
  );
}

export default function NotificationsPage() {
  const { items, unreadCount, hasMore, status, loadMore, markRead, markAllRead } = useNotifications();
  const navigate = useNavigate();
  const [loadingMore, setLoadingMore] = useState(false);

  function open(n) {
    if (!n.readAt) markRead(n.id);
    if (n.link?.startsWith("/")) navigate(n.link);
  }

  async function more() {
    setLoadingMore(true);
    try {
      await loadMore();
    } finally {
      setLoadingMore(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-xl font-bold tracking-tight sm:text-2xl">Notifications</h1>
        {unreadCount > 0 && (
          <Button variant="ghost" onClick={markAllRead}>
            <CheckCheck aria-hidden="true" className="h-4 w-4" /> Mark all as read
          </Button>
        )}
      </div>
      <PushCard />
      {status === "loading" && (
        <div className="py-8 text-center text-brand-600">
          <Spinner label="Loading notifications…" />
        </div>
      )}
      {status === "error" && <Alert type="error">Could not load notifications. Check your connection and refresh.</Alert>}
      {status === "ready" && items.length === 0 && <p className="rounded-xl border border-line bg-white p-6 text-center text-sm text-ink-secondary">No notifications yet.</p>}
      <ul className="space-y-2">
        {items.map((n) => (
          <li key={n.id}>
            <button
              type="button"
              onClick={() => open(n)}
              className={`flex w-full gap-3 rounded-xl border p-4 text-left ${n.readAt ? "border-line bg-white" : "border-brand-100 bg-brand-50"}`}
            >
              <span aria-hidden="true" className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${n.readAt ? "bg-transparent" : "bg-brand-600"}`} />
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-baseline justify-between gap-x-3">
                  <span className="font-semibold">{n.title}</span>
                  <span className="text-xs text-ink-muted">{timeAgo(n.createdAt)}</span>
                </span>
                <span className="mt-0.5 block text-sm break-words text-ink-secondary">{n.body}</span>
                {!n.readAt && <span className="sr-only">Unread</span>}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {hasMore && (
        <Button variant="secondary" onClick={more} loading={loadingMore} className="w-full">
          Show older
        </Button>
      )}
    </div>
  );
}
