// Groups notifications so one request or job is one card instead of a row per step.

const REQUEST_LINK = /^\/(?:app|provider)\/requests\/([^/?#]+)/;

// Same request = same thread. Others (documents, penalties, reports) are grouped by the page they open.
function threadKey(n) {
  return n.requestId ?? n.link?.match(REQUEST_LINK)?.[1] ?? n.link ?? n.id;
}

// items must be newest first. Returns threads newest first: { key, latest, earlier, unreadIds, subject }.
export function toThreads(items) {
  const threads = new Map();
  for (const n of items) {
    const key = threadKey(n);
    if (!threads.has(key)) threads.set(key, { key, latest: n, earlier: [], unreadIds: [], subject: null });
    const t = threads.get(key);
    if (t.latest !== n) t.earlier.push(n);
    if (!n.readAt) t.unreadIds.push(n.id);
    t.subject ??= n.subject ?? null;
  }
  return [...threads.values()];
}

const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

// "Today", "Yesterday", "Last 7 days" or "Older"
function dayLabel(value) {
  const days = Math.round((startOfDay(new Date()) - startOfDay(new Date(value))) / 86400000);
  if (days <= 0) return "Today";
  if (days === 1) return "Yesterday";
  return days < 7 ? "Last 7 days" : "Older";
}

// [{ label, threads }] placed by each thread's newest update, in order.
export function byDay(threads) {
  const groups = [];
  for (const t of threads) {
    const label = dayLabel(t.latest.createdAt);
    if (groups.at(-1)?.label !== label) groups.push({ label, threads: [] });
    groups.at(-1).threads.push(t);
  }
  return groups;
}

// Today: "5 min ago". Before today: "3:42 PM", with the date when it was not yesterday.
export function whenText(value) {
  const d = new Date(value);
  const label = dayLabel(value);
  if (label === "Today") {
    const minutes = Math.floor((Date.now() - d.getTime()) / 60000);
    if (minutes < 1) return "Just now";
    return minutes < 60 ? `${minutes} min ago` : `${Math.floor(minutes / 60)} hr ago`;
  }
  const time = d.toLocaleTimeString(undefined, { timeStyle: "short" });
  if (label === "Yesterday") return time;
  return `${d.toLocaleDateString(undefined, { day: "numeric", month: "short" })}, ${time}`;
}
