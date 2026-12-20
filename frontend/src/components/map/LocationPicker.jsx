import { useEffect } from "react";
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import markerIcon from "leaflet/dist/images/marker-icon.png";
import markerIcon2x from "leaflet/dist/images/marker-icon-2x.png";
import markerShadow from "leaflet/dist/images/marker-shadow.png";

// Bundlers break Leaflet's default icon paths; point them at the imported assets. Leaflet would still
// put its own guessed image folder in front of these addresses, so that lookup is removed.
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({ iconUrl: markerIcon, iconRetinaUrl: markerIcon2x, shadowUrl: markerShadow });

export const DEFAULT_CENTER = { lat: 33.6844, lng: 73.0479 }; // Islamabad

function ClickToPlace({ onChange }) {
  useMapEvents({ click: (e) => onChange({ lat: e.latlng.lat, lng: e.latlng.lng }) });
  return null;
}

function Recenter({ position }) {
  const map = useMap();
  useEffect(() => {
    if (position) map.setView([position.lat, position.lng], Math.max(map.getZoom(), 16));
  }, [map, position]);
  return null;
}

// Tap the map or drag the pin to set a location.
export default function LocationPicker({ value, onChange, className = "" }) {
  const center = value ?? DEFAULT_CENTER;
  return (
    <div className={`relative isolate overflow-hidden rounded-3xl border border-line/70 ${className}`}>
      <MapContainer center={[center.lat, center.lng]} zoom={value ? 16 : 12} scrollWheelZoom={false} className="h-full w-full">
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <ClickToPlace onChange={onChange} />
        <Recenter position={value} />
        {value && (
          <Marker
            position={[value.lat, value.lng]}
            draggable
            eventHandlers={{ dragend: (e) => onChange({ lat: e.target.getLatLng().lat, lng: e.target.getLatLng().lng }) }}
          />
        )}
      </MapContainer>
    </div>
  );
}
