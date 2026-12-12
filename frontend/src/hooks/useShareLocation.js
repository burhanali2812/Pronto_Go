import { useEffect, useRef, useState } from "react";
import { shareLocation } from "../services/job.service.js";

const SEND_EVERY_MS = 10000;

// While `active` (the worker is on the way), watch the phone's GPS and send the position to the
// server at most every 10 seconds. The customer sees it live on a map.
// status: "off" | "starting" | "sharing" | "denied" | "unsupported" | "error"
export function useShareLocation(jobId, active) {
  const [status, setStatus] = useState("off");
  const lastSent = useRef(0);
  const pending = useRef(null);

  useEffect(() => {
    if (!active) {
      setStatus("off");
      return undefined;
    }
    if (!navigator.geolocation) {
      setStatus("unsupported");
      return undefined;
    }

    let stopped = false;
    let timer = null;
    setStatus("starting");

    async function send() {
      timer = null;
      const coords = pending.current;
      if (!coords || stopped) return;
      pending.current = null;
      lastSent.current = Date.now();
      try {
        await shareLocation(jobId, coords);
        if (!stopped) setStatus("sharing");
      } catch (error) {
        if (stopped) return;
        // 409: the job moved on (e.g. arrived); stop quietly. Anything else: show it and keep trying.
        if (error?.response?.status === 409) stopped = true;
        else setStatus("error");
      }
    }

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        pending.current = { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
        if (timer) return;
        const wait = Math.max(0, lastSent.current + SEND_EVERY_MS - Date.now());
        timer = setTimeout(send, wait);
      },
      (error) => {
        if (!stopped) setStatus(error.code === error.PERMISSION_DENIED ? "denied" : "error");
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 30000 },
    );

    return () => {
      stopped = true;
      navigator.geolocation.clearWatch(watchId);
      if (timer) clearTimeout(timer);
    };
  }, [jobId, active]);

  return status;
}
