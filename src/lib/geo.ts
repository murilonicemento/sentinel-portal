/** Célula de 1 grau do risk-evaluation: truncar, não arredondar (-22,9 vira -22). */
export function riskCell(latitude: number, longitude: number) {
  // `|| 0` evita -0 na URL.
  return { latitude: Math.trunc(latitude) || 0, longitude: Math.trunc(longitude) || 0 };
}

export interface LatLon {
  latitude: number;
  longitude: number;
}

/** Círculo aproximado por um polígono GeoJSON ([lon, lat]). */
export function circlePolygon(center: LatLon, radiusMeters: number, steps = 64): [number, number][] {
  const earth = 6_371_000;
  const lat = (center.latitude * Math.PI) / 180;
  const lon = (center.longitude * Math.PI) / 180;
  const d = radiusMeters / earth;
  const ring: [number, number][] = [];
  for (let i = 0; i <= steps; i++) {
    const brng = (2 * Math.PI * i) / steps;
    const lat2 = Math.asin(Math.sin(lat) * Math.cos(d) + Math.cos(lat) * Math.sin(d) * Math.cos(brng));
    const lon2 =
      lon +
      Math.atan2(Math.sin(brng) * Math.sin(d) * Math.cos(lat), Math.cos(d) - Math.sin(lat) * Math.sin(lat2));
    ring.push([(lon2 * 180) / Math.PI, (lat2 * 180) / Math.PI]);
  }
  return ring;
}

export const isValidLatitude = (n: number) => Number.isFinite(n) && n >= -90 && n <= 90;
export const isValidLongitude = (n: number) => Number.isFinite(n) && n >= -180 && n <= 180;
