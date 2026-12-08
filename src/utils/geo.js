// Utilitas koordinat. Batas Kota Bandung sama dengan shared kernel di microservice (lib.js).
export const BANDUNG = { minLat: -6.98, maxLat: -6.8, minLng: 107.53, maxLng: 107.74 };
export const PUSAT_KOTA = { lat: -6.9219, lng: 107.6069, label: 'Alun-Alun Bandung (pusat kota)' };

export function inBandung(lat, lng) {
  return (
    typeof lat === 'number' && typeof lng === 'number' &&
    lat >= BANDUNG.minLat && lat <= BANDUNG.maxLat && lng >= BANDUNG.minLng && lng <= BANDUNG.maxLng
  );
}

// Jarak garis lurus dua koordinat dalam meter (rumus haversine).
export function haversineM(lat1, lng1, lat2, lng2) {
  const R = 6371000;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

// Perkiraan waktu tempuh dalam kota bila API rute tidak tersedia:
// jarak garis lurus x 1,3 (jalan tidak lurus) pada 20 km/jam, ditambah 5 menit parkir/jalan kaki.
export function estimateTravelMin(a, b) {
  const m = haversineM(a.lat, a.lng, b.lat, b.lng);
  return Math.round(((m * 1.3) / 1000 / 20) * 60 + 5);
}

export function formatJarak(m) {
  const v = Number(m) || 0;
  if (v < 1000) return `${Math.round(v)} m`;
  return `${(v / 1000).toFixed(1).replace('.', ',')} km`;
}
