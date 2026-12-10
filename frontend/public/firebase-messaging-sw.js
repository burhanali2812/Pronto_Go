/* ProntoGo push service worker (Firebase Cloud Messaging, data-only messages).
   No secrets here. When a ProntoGo tab is visible the app already updates live through
   Socket.IO, so the system notification is skipped to avoid duplicate alerts. */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let data = {};
  try {
    const payload = event.data ? event.data.json() : {};
    data = payload.data || payload.notification || {};
  } catch {
    return;
  }
  if (!data.title) return;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((windows) => {
      if (windows.some((w) => w.visibilityState === "visible")) return undefined;
      return self.registration.showNotification(data.title, {
        body: data.body || "",
        icon: "/android-chrome-192x192.png",
        badge: "/favicon-32x32.png",
        tag: data.notificationId || undefined,
        data: { link: data.link || "/" },
      });
    }),
  );
});

// Open (or focus) the page the notification is about. Only same-site paths are followed.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const link = event.notification.data && event.notification.data.link;
  const target = new URL(typeof link === "string" && link.startsWith("/") && !link.startsWith("//") ? link : "/", self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((windows) => {
      const open = windows.find((w) => new URL(w.url).origin === self.location.origin);
      if (open) return open.focus().then((w) => (w && "navigate" in w ? w.navigate(target) : undefined));
      return self.clients.openWindow(target);
    }),
  );
});
