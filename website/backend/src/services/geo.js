// Geospatial helpers + optional Google Maps Platform calls (Geocoding, Places API New)
const config = require('../config');

const R = 6371; // km
const toRad = (d) => (d * Math.PI) / 180;

function haversineKm(lat1, lng1, lat2, lng2) {
  const dLat = toRad(lat2 - lat1), dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

// Bounding box for a fast SQL pre-filter before exact haversine
function bbox(lat, lng, radiusKm) {
  const dLat = radiusKm / 111.32;
  const dLng = radiusKm / (111.32 * Math.max(Math.cos(toRad(lat)), 0.01));
  return { minLat: lat - dLat, maxLat: lat + dLat, minLng: lng - dLng, maxLng: lng + dLng };
}

// Road distance is typically ~1.3x straight-line distance in rural India
const ROAD_FACTOR = 1.3;
const roadKm = (km) => km * ROAD_FACTOR;

function validLatLng(lat, lng) {
  return Number.isFinite(lat) && Number.isFinite(lng) && lat >= 6 && lat <= 38 && lng >= 68 && lng <= 98; // India bounds
}

function directionsUrl(lat, lng) {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
}

async function reverseGeocode(lat, lng) {
  if (!config.googleMapsKey) return null;
  const url = `https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat},${lng}&language=en&key=${config.googleMapsKey}`;
  const r = await fetch(url);
  const j = await r.json();
  if (j.status !== 'OK' || !j.results?.length) return null;
  const comps = j.results[0].address_components;
  const pick = (t) => comps.find((c) => c.types.includes(t))?.long_name;
  return {
    address: j.results[0].formatted_address,
    state: pick('administrative_area_level_1'),
    district: pick('administrative_area_level_3') || pick('administrative_area_level_2'),
    village: pick('locality') || pick('sublocality') || pick('administrative_area_level_4'),
  };
}

async function geocode(text) {
  if (!config.googleMapsKey) return null;
  const url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(text)}&region=in&key=${config.googleMapsKey}`;
  const r = await fetch(url);
  const j = await r.json();
  if (j.status !== 'OK' || !j.results?.length) return null;
  const { lat, lng } = j.results[0].geometry.location;
  return { lat, lng };
}

// Text queries used to discover real-world places on Google Maps for each partner type
const GOOGLE_QUERIES = {
  testing: 'grain quality testing laboratory',
  collection: 'grain warehouse procurement centre anaj mandi',
  logistics: 'truck transport goods carrier',
};

async function googlePlacesNearby(type, lat, lng, radiusKm) {
  if (!config.googleMapsKey || !GOOGLE_QUERIES[type]) return [];
  const r = await fetch('https://places.googleapis.com/v1/places:searchText', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': config.googleMapsKey,
      'X-Goog-FieldMask': 'places.id,places.displayName,places.formattedAddress,places.location,places.nationalPhoneNumber,places.rating,places.googleMapsUri',
    },
    body: JSON.stringify({
      textQuery: GOOGLE_QUERIES[type],
      languageCode: 'en',
      regionCode: 'IN',
      maxResultCount: 15,
      locationBias: { circle: { center: { latitude: lat, longitude: lng }, radius: Math.min(radiusKm * 1000, 50000) } },
    }),
  });
  if (!r.ok) { console.warn('[places]', r.status, await r.text()); return []; }
  const j = await r.json();
  return (j.places || []).map((p) => {
    const distance_km = haversineKm(lat, lng, p.location.latitude, p.location.longitude);
    return {
      id: `g:${p.id}`, source: 'google', type,
      name: p.displayName?.text, address: p.formattedAddress,
      lat: p.location.latitude, lng: p.location.longitude,
      phone: p.nationalPhoneNumber || null, rating: p.rating || null,
      distance_km: +distance_km.toFixed(2), maps_url: p.googleMapsUri, verified: 0,
    };
  }).filter((p) => p.distance_km <= radiusKm);
}

module.exports = { haversineKm, bbox, roadKm, ROAD_FACTOR, validLatLng, directionsUrl, reverseGeocode, geocode, googlePlacesNearby };
