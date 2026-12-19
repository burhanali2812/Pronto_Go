import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import {
  ArrowRight,
  Bell,
  BellRing,
  BriefcaseBusiness,
  CheckCheck,
  ChevronDown,
  CircleCheckBig,
  CircleX,
  Clock,
  Flag,
  HandCoins,
  Inbox,
  Navigation,
  Receipt,
  Scale,
  Search,
  ShieldCheck,
  Wallet,
  Wrench,
} from "lucide-react";
import { useNotifications } from "../context/NotificationsContext.jsx";
import { enablePush, pushSupport } from "../services/firebase.js";
import { byDay, toThreads, whenText } from "../utils/notificationThreads.js";
import Button from "../components/ui/Button.jsx";
import Alert from "../components/ui/Alert.jsx";
import PageHeader from "../components/ui/PageHeader.jsx";
import EmptyState from "../components/ui/EmptyState.jsx";
import Segmented from "../components/ui/Segmented.jsx";
import { ListSkeleton } from "../components/ui/PageSkeleton.jsx";

// Colour tells what kind of news it is: blue = new or moving, sky = good or done, yellow = price,
// red = cancelled, declined or a penalty, grey = ran out of time.
const TONE = {
  moving: "bg-tone-lavender text-lilac-ink",
  good: "bg-tone-mint text-mint-700",
  price: "bg-tone-yellow text-peach-ink",
  bad: "bg-red-50 text-red-600",
  quiet: "bg-page text-ink-muted",
};
// Most specific prefix first; everything else falls back by family.
const KINDS = [
  ["JOB_CANCELLED", CircleX, TONE.bad],
  ["JOB_ON_THE_WAY", Navigation, TONE.moving],
  ["JOB_INSPECTION", Search, TONE.moving],
  ["JOB_IN_PROGRESS", Wrench, TONE.moving],
  ["JOB_COMPLETED", CircleCheckBig, TONE.good],
  ["JOB_PAID", Wallet, TONE.good],
  ["JOB_FEE_PAID", Wallet, TONE.good],
  ["JOB_PRICE_REJECTED", CircleX, TONE.bad],
  ["JOB_PRICE", Receipt, TONE.price],
  ["JOB", BriefcaseBusiness, TONE.moving],
  ["OFFER_REJECTED", CircleX, TONE.bad],
  ["OFFER_EXPIRED", Clock, TONE.quiet],
  ["OFFER_CLOSED", Clock, TONE.quiet],
  ["OFFER", HandCoins, TONE.good],
  ["REQUEST", Inbox, TONE.moving],
  ["VERIFICATION_APPROVED", ShieldCheck, TONE.good],
  ["VERIFICATION", ShieldCheck, TONE.price],
  ["PENALTY_SETTLED", Scale, TONE.good],
  ["PENALTY", Scale, TONE.bad],
  ["REPORT", Flag, TONE.price],
];
function kindOf(type = "") {
  const k = KINDS.find(([prefix]) => type.startsWith(prefix));
  return k ? { Icon: k[1], cls: k[2] } : { Icon: Bell, cls: TONE.quiet };
}

// What the card is about (when there is no service name) and what opening it does.
const PLACES = [
  [/\/jobs\//, "Job", "Open job"],
  [/\/requests\//, "Request", "Open request"],
  [/\/penalties/, "Penalties", "See penalties"],
  [/\/reports\//, "Problem report", "Open report"],
  [/\/admin\/providers\//, "Provider check", "Review provider"],
  [/\/setup/, "Business documents", "See documents"],
];
function placeOf(link) {
  const p = PLACES.find(([pattern]) => pattern.test(link ?? ""));
  return { about: p?.[1] ?? "Update", action: p?.[2] ?? "Open" };
}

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

  if (!state || state === "granted")
    return state === "granted" ? (
      <p className="flex items-center gap-2 text-sm font-medium text-teal">
        <BellRing aria-hidden="true" className="h-4 w-4" /> Phone and browser alerts are on for this device.
      </p>
    ) : null;
  if (state === "unsupported") return <p className="text-sm text-ink-muted">This browser cannot show alerts when ProntoGo is closed. You will still see everything here.</p>;
  if (state === "denied") {
    return (
      <Alert type="info" title="Alerts are blocked">
        You blocked notifications for this site. To get alerts, allow notifications in your browser's site settings. You will still see everything here.
      </Alert>
    );
  }
  return (
    <div className="rounded-3xl bg-tone-lavender p-4">
      <div className="flex flex-wrap items-center gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-surface text-brand-600">
          <BellRing aria-hidden="true" className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1 basis-48">
          <h2 className="text-sm font-bold">Get alerts when the app is closed</h2>
          <p className="text-xs text-ink-secondary">We tell you right away when something needs you.</p>
        </div>
        <Button onClick={enable} loading={busy} className="w-full sm:w-auto">
          Turn on alerts
        </Button>
      </div>
      <Alert type="error" className="mt-3">{error}</Alert>
    </div>
  );
}

// One request or job: its newest update, what it is about, and the earlier steps folded underneath.
function ThreadCard({ thread, onOpen }) {
  const [expanded, setExpanded] = useState(false);
  const { latest, earlier, unreadIds } = thread;
  const { Icon, cls } = kindOf(latest.type);
  const { about, action } = placeOf(latest.link);
  const unread = unreadIds.length;
  const canOpen = latest.link?.startsWith("/");

  return (
    <li className={`overflow-hidden rounded-3xl border bg-surface shadow-card ${unread ? "border-brand-200" : "border-line/70"}`}>
      <button type="button" onClick={() => onOpen(thread)} className="group flex w-full items-start gap-3.5 p-4 text-left transition-colors hover:bg-page/60 sm:p-5">
        <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-2xl ${cls}`}>
          <Icon aria-hidden="true" className="h-6 w-6" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center justify-between gap-3 text-xs">
            <span className="truncate font-semibold text-brand-600">{thread.subject ?? about}</span>
            <span className="shrink-0 text-ink-muted">{whenText(latest.createdAt)}</span>
          </span>
          <span className="mt-1 flex items-center gap-2">
            <span className={`text-base leading-snug ${unread ? "font-bold" : "font-semibold text-ink-secondary"}`}>{latest.title}</span>
            {unread > 0 && (
              <span className="shrink-0 rounded-full bg-brand-600 px-2 py-0.5 text-[11px] font-bold text-white">
                {unread === 1 ? "New" : `${unread} new`}
              </span>
            )}
          </span>
          <span className="mt-1 block text-sm leading-relaxed break-words text-ink-secondary">{latest.body}</span>
          {canOpen && (
            <span className="mt-2.5 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-600">
              {action} <ArrowRight aria-hidden="true" className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </span>
          )}
        </span>
      </button>

      {earlier.length > 0 && (
        <div className="border-t border-line">
          <button
            type="button"
            aria-expanded={expanded}
            onClick={() => setExpanded((v) => !v)}
            className="flex min-h-11 w-full items-center justify-between gap-3 px-4 text-left text-sm font-medium text-ink-secondary transition-colors hover:bg-page/60 hover:text-ink sm:px-5"
          >
            {expanded ? "Hide earlier updates" : `${earlier.length} earlier ${earlier.length === 1 ? "update" : "updates"}`}
            <ChevronDown aria-hidden="true" className={`h-4 w-4 transition-transform ${expanded ? "rotate-180" : ""}`} />
          </button>
          {expanded && (
            <ol className="space-y-4 px-4 pt-1 pb-5 sm:px-5">
              {earlier.map((n) => {
                const kind = kindOf(n.type);
                return (
                  <li key={n.id} className="flex items-start gap-3.5">
                    <span className="grid w-12 shrink-0 place-items-center">
                      <span className={`grid h-8 w-8 place-items-center rounded-full ${kind.cls}`}>
                        <kind.Icon aria-hidden="true" className="h-4 w-4" />
                      </span>
                    </span>
                    <div className="min-w-0 flex-1 text-sm">
                      <p className="flex items-baseline justify-between gap-3">
                        <span className={n.readAt ? "font-medium" : "font-bold"}>{n.title}</span>
                        <span className="shrink-0 text-xs text-ink-muted">{whenText(n.createdAt)}</span>
                      </p>
                      <p className="mt-0.5 break-words text-ink-secondary">{n.body}</p>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      )}
    </li>
  );
}

export default function NotificationsPage() {
  const { items, unreadCount, hasMore, status, loadMore, markRead, markAllRead } = useNotifications();
  const navigate = useNavigate();
  const [loadingMore, setLoadingMore] = useState(false);
  const [filter, setFilter] = useState("all");

  const threads = useMemo(() => toThreads(items), [items]);
  const shown = filter === "unread" ? threads.filter((t) => t.unreadIds.length > 0) : threads;

  // Opening a card reads all of its updates: the page it opens shows every one of them.
  function open(thread) {
    markRead(thread.unreadIds);
    if (thread.latest.link?.startsWith("/")) navigate(thread.latest.link);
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
    <div className="max-w-3xl space-y-5">
      <PageHeader
        icon={Bell}
        title="Notifications"
        subtitle={unreadCount > 0 ? `${unreadCount} new ${unreadCount === 1 ? "update" : "updates"}` : "You're all caught up."}
        actions={
          unreadCount > 0 && (
            <Button variant="secondary" onClick={markAllRead}>
              <CheckCheck aria-hidden="true" className="h-4 w-4" /> Mark all as read
            </Button>
          )
        }
      />
      <PushCard />
      {status === "loading" && <ListSkeleton label="Loading notifications…" />}
      {status === "error" && <Alert type="error">Could not load notifications. Check your connection and refresh.</Alert>}
      {status === "ready" && items.length === 0 && <EmptyState icon={Bell} title="No notifications yet" text="Offers, job updates and price changes will show up here." />}
      {items.length > 0 && (
        <Segmented
          label="Filter notifications"
          value={filter}
          onChange={setFilter}
          options={[
            { value: "all", label: "All" },
            { value: "unread", label: "New", count: unreadCount },
          ]}
        />
      )}
      {items.length > 0 && shown.length === 0 && (
        <EmptyState
          icon={CheckCheck}
          title={unreadCount > 0 ? "Your new updates are further back" : "Nothing new"}
          text={unreadCount > 0 ? "Choose “Show older” to see them." : "You have seen everything. Choose All to look back."}
        />
      )}
      {byDay(shown).map(({ label, threads: list }) => (
        <section key={label} aria-label={label}>
          <h2 className="mb-2.5 px-1 text-sm font-bold text-ink-secondary">{label}</h2>
          <ul className="space-y-3">
            {list.map((t) => (
              <ThreadCard key={t.key} thread={t} onOpen={open} />
            ))}
          </ul>
        </section>
      ))}
      {hasMore && (
        <Button variant="secondary" onClick={more} loading={loadingMore} className="w-full">
          Show older
        </Button>
      )}
    </div>
  );
}
