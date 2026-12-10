// Firebase Cloud Messaging (browser). Only public web-app config is used here.
// The Firebase SDK is large, so it is loaded only when push is actually used.
import { registerDeviceToken, unregisterDeviceToken } from "./notification.service.js";

const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};
const vapidKey = import.meta.env.VITE_FIREBASE_VAPID_KEY;
const TOKEN_KEY = "pg_push_token";

let messagingPromise = null;

// null when push cannot work here (not configured, unsupported browser, insecure origin).
function messaging() {
  if (!messagingPromise) {
    messagingPromise = (async () => {
      if (!config.apiKey || !config.projectId || !config.messagingSenderId || !config.appId || !vapidKey) return null;
      if (!("serviceWorker" in navigator) || !("Notification" in window)) return null;
      const [{ initializeApp }, fcm] = await Promise.all([import("firebase/app"), import("firebase/messaging")]);
      if (!(await fcm.isSupported())) return null;
      return { m: fcm.getMessaging(initializeApp(config)), fcm };
    })().catch(() => null);
  }
  return messagingPromise;
}

export async function pushSupport() {
  if (!(await messaging())) return "unsupported";
  return Notification.permission; // "default" | "granted" | "denied"
}

async function currentToken({ m, fcm }) {
  const registration = await navigator.serviceWorker.register("/firebase-messaging-sw.js");
  await navigator.serviceWorker.ready;
  return fcm.getToken(m, { vapidKey, serviceWorkerRegistration: registration });
}

// Ask only after the user taps "Enable" (never on page load).
export async function enablePush() {
  const m = await messaging();
  if (!m) return "unsupported";
  const permission = await Notification.requestPermission();
  if (permission !== "granted") return permission;
  await syncPushToken();
  return "granted";
}

// Called after login/app start when permission was already granted: refreshes and re-links the token.
export async function syncPushToken() {
  if (!("Notification" in window) || Notification.permission !== "granted") return; // skip loading the SDK
  const m = await messaging();
  if (!m) return;
  const token = await currentToken(m);
  if (!token) return;
  await registerDeviceToken(token);
  localStorage.setItem(TOKEN_KEY, token);
}

// On logout: stop pushes to this browser for the signed-out account.
export async function disablePushForThisDevice() {
  const token = localStorage.getItem(TOKEN_KEY);
  localStorage.removeItem(TOKEN_KEY);
  if (!token) return;
  await unregisterDeviceToken(token).catch(() => {});
  const m = await messaging();
  if (m) await m.fcm.deleteToken(m.m).catch(() => {});
}
