import { useEffect, useMemo, useState } from "react";
import { MapContainer, Marker, TileLayer, useMap } from "react-leaflet";
import L from "leaflet";
import { Navigation } from "lucide-react";
import { useSocketEvent } from "../../hooks/useSocketEvent.js";
import "./LocationPicker.jsx"; // shared Leaflet setup (CSS + default marker icons)

// The worker is drawn as a pulsing blue dot; the customer's place uses the normal pin.
const workerIcon = L.divIcon({
  className: "",
  html: '<span class="relative grid h-9 w-9 place-items-center"><span class="absolute inset-0 rounded-full bg-brand-600/25 motion-safe:animate-ping"></span><span class="relative h-5 w-5 rounded-full border-[3px] border-white bg-brand-600 shadow-lift"></span></span>',
  iconSize: [36, 36],
  iconAnchor: [18, 18],
});

function distanceKm(a, b) {
  const rad = (d) => (d * Math.PI) / 180;
  const dLat = rad(b.latitude - a.latitude);
  const dLng = rad(b.longitude - a.longitude);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

function secondsAgo(date, now) {
  const s = Math.max(0, Math.round((now - new Date(date).getTime()) / 1000));
  if (s < 60) return `${s}s ago`;
  return `${Math.round(s / 60)} min ago`;
}

// Keeps both the worker and the customer's place in view as the worker moves.
function FitBoth({ worker, home }) {
  const map = useMap();
  useEffect(() => {
    if (!worker) {
      map.setView([home.latitude, home.longitude], 15);
      return;
    }
    map.fitBounds(
      [
        [worker.latitude, worker.longitude],
        [home.latitude, home.longitude],
      ],
      { padding: [48, 48], maxZoom: 17 },
    );
  }, [map, worker, home]);
  return null;
}

// Live map for the customer while the worker is on the way. The server pushes each new
// position over Socket.IO ("job:worker_location"); the job's saved location is the starting point.
export default function WorkerTrackingMap({ job, home }) {
  const [location, setLocation] = useState(job.workerLocation);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => setLocation(job.workerLocation), [job.workerLocation]);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 5000);
    return () => clearInterval(timer);
  }, []);

  useSocketEvent("job:worker_location", (p) => {
    if (p?.jobId === job.id) setLocation({ latitude: p.latitude, longitude: p.longitude, updatedAt: p.updatedAt });
  });

  const worker = useMemo(() => (location ? { latitude: location.latitude, longitude: location.longitude } : null), [location]);
  const homePoint = useMemo(() => ({ latitude: home.latitude, longitude: home.longitude }), [home.latitude, home.longitude]);
  const km = worker ? distanceKm(worker, homePoint) : null;

  return (
    <section aria-labelledby="track-worker" className="overflow-hidden rounded-3xl border border-line/70 bg-surface shadow-card">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-5">
        <h2 id="track-worker" className="flex items-center gap-2 text-base font-bold">
          <Navigation aria-hidden="true" className="h-5 w-5 text-brand-600" /> {job.worker.fullName} is on the way
        </h2>
        <p className="text-sm text-ink-secondary" aria-live="polite">
          {worker
            ? `${km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(1)} km`} away · updated ${secondsAgo(location.updatedAt, now)}`
            : "Waiting for the worker's location…"}
        </p>
      </div>
      <div className="relative isolate h-64 sm:h-80">
        <MapContainer center={[home.latitude, home.longitude]} zoom={15} scrollWheelZoom={false} className="h-full w-full">
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <Marker position={[home.latitude, home.longitude]} title="Your location" />
          {worker && <Marker position={[worker.latitude, worker.longitude]} icon={workerIcon} title={job.worker.fullName} />}
          <FitBoth worker={worker} home={homePoint} />
        </MapContainer>
      </div>
      <p className="px-4 py-2.5 text-xs text-ink-muted sm:px-5">
        Straight-line distance. The location is shared only while the worker is on the way and stops when they arrive.
      </p>
    </section>
  );
}
