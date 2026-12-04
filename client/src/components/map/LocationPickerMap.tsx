import React from 'react';
import { MapContainer, Marker, TileLayer, useMapEvents } from 'react-leaflet';
import L from 'leaflet';

const pickerIcon = L.divIcon({
  className: 'custom-water-marker',
  html: `<div style="width:24px;height:24px;border-radius:9999px;background:#0d5c75;border:3px solid #ffffff;box-shadow:0 2px 8px rgba(0,0,0,0.4);"></div>`,
  iconSize: [24, 24],
  iconAnchor: [12, 12],
});

function ClickHandler({
  onSelect,
}: {
  onSelect: (lat: number, lng: number) => void;
}) {
  useMapEvents({
    click(e) {
      onSelect(
        Math.round(e.latlng.lat * 1000000) / 1000000,
        Math.round(e.latlng.lng * 1000000) / 1000000
      );
    },
  });
  return null;
}

export const LocationPickerMap: React.FC<{
  latitude: number;
  longitude: number;
  onChange: (lat: number, lng: number) => void;
}> = ({ latitude, longitude, onChange }) => {
  const lat = Number.isFinite(latitude) ? latitude : 19.845;
  const lng = Number.isFinite(longitude) ? longitude : 73.998;

  return (
    <div className="h-56 w-full overflow-hidden rounded-xl border border-slate-300 dark:border-slate-700">
      <MapContainer
        center={[lat, lng]}
        zoom={13}
        scrollWheelZoom
        className="h-full w-full"
      >
        <TileLayer
          attribution="&copy; OpenStreetMap contributors"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <ClickHandler onSelect={onChange} />
        <Marker position={[lat, lng]} icon={pickerIcon} />
      </MapContainer>
    </div>
  );
};
