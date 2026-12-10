// Firebase Cloud Messaging (server side). Optional: without the FIREBASE_* variables push is skipped
// and in-app notifications still work. Credentials stay on the backend.
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getMessaging } from "firebase-admin/messaging";
import { env } from "../../config/env.js";

let messaging = null;

export function isPushConfigured() {
  return Boolean(env.FIREBASE_PROJECT_ID && env.FIREBASE_CLIENT_EMAIL && env.FIREBASE_PRIVATE_KEY);
}

function client() {
  if (messaging) return messaging;
  const app =
    getApps()[0] ??
    initializeApp({
      credential: cert({
        projectId: env.FIREBASE_PROJECT_ID,
        clientEmail: env.FIREBASE_CLIENT_EMAIL,
        privateKey: env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, "\n"),
      }),
    });
  messaging = getMessaging(app);
  return messaging;
}

// Tokens FCM says will never work again; the caller deactivates them.
const DEAD_TOKEN_CODES = new Set(["messaging/registration-token-not-registered", "messaging/invalid-registration-token", "messaging/invalid-argument"]);

// Data-only message so the service worker decides how to show it and where a click goes.
export async function sendPush(tokens, { title, body, link, notificationId }) {
  if (!isPushConfigured() || tokens.length === 0) return { dead: [] };
  const result = await client().sendEachForMulticast({
    tokens,
    data: { title, body, link: link ?? "/", notificationId },
    webpush: { headers: { Urgency: "high", TTL: "86400" } },
  });
  const dead = [];
  result.responses.forEach((r, i) => {
    if (!r.success && DEAD_TOKEN_CODES.has(r.error?.code)) dead.push(tokens[i]);
    else if (!r.success) console.error("Push failed:", r.error?.code ?? r.error?.message);
  });
  return { dead };
}
