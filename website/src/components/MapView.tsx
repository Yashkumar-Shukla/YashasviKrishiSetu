// Leaflet map with OpenStreetMap tiles (free, no API key). Loaded lazily only on map pages.
import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

export interface MapMarker { id: string; lat: number; lng: number; label: string; color?: string }

export default function MapView({ center, markers, radiusKm, onSelect, ariaLabel }:
  { center: { lat: number; lng: number }; markers: MapMarker[]; radiusKm?: number; onSelect?: (id: string) => void; ariaLabel: string }) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!el.current || map.current) return;
    map.current = L.map(el.current, { scrollWheelZoom: false, attributionControl: true }).setView([center.lat, center.lng], 9);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18, attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map.current);
    layer.current = L.layerGroup().addTo(map.current);
    return () => { map.current?.remove(); map.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const m = map.current, g = layer.current;
    if (!m || !g) return;
    g.clearLayers();
    L.circleMarker([center.lat, center.lng], { radius: 9, color: '#fff', weight: 3, fillColor: '#C8502A', fillOpacity: 1 })
      .bindTooltip('You / आप').addTo(g);
    if (radiusKm) L.circle([center.lat, center.lng], { radius: radiusKm * 1000, color: '#3F6B34', weight: 1, fillOpacity: 0.04 }).addTo(g);
    const pts: L.LatLngExpression[] = [[center.lat, center.lng]];
    for (const mk of markers) {
      const c = L.circleMarker([mk.lat, mk.lng], { radius: 7, color: '#fff', weight: 2, fillColor: mk.color ?? '#2F5A2A', fillOpacity: 0.95 });
      c.bindTooltip(mk.label);
      if (onSelect) c.on('click', () => onSelect(mk.id));
      c.addTo(g);
      pts.push([mk.lat, mk.lng]);
    }
    if (pts.length > 1) m.fitBounds(L.latLngBounds(pts), { padding: [30, 30], maxZoom: 12 });
    else m.setView([center.lat, center.lng], 10);
  }, [center.lat, center.lng, markers, radiusKm, onSelect]);

  return <div ref={el} className="map" role="region" aria-label={ariaLabel} />;
}
