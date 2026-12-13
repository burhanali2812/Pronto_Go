import { useCallback, useEffect } from "react";
import { useAuth } from "../context/AuthContext.jsx";
import { fetchMyProvider } from "../services/provider.service.js";
import { useSocketEvent } from "./useSocketEvent.js";

const FALLBACK_REFRESH_MS = 20000;

// Documents are read in the background on the server. Keeps the business's verification state
// fresh: live updates over the socket, plus a slow refresh while waiting in case one was missed.
export function useVerificationUpdates() {
  const { provider, setSession } = useAuth();
  const reload = useCallback(
    () =>
      fetchMyProvider()
        .then((updated) => setSession((s) => (s ? { ...s, provider: updated } : s)))
        .catch(() => {}),
    [setSession],
  );
  useSocketEvent("verification:updated", reload, { onReconnect: reload });

  const waiting = Boolean(provider?.verificationChecking || provider?.documents?.some((d) => d.reading));
  useEffect(() => {
    if (!waiting) return undefined;
    const timer = setInterval(reload, FALLBACK_REFRESH_MS);
    return () => clearInterval(timer);
  }, [waiting, reload]);
}
