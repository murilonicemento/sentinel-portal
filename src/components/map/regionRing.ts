import type { Region } from "@/api/riskCatalog";
import { circlePolygon } from "@/lib/geo";

export function regionRing(region: Region): [number, number][] | undefined {
  const coords = region.regionBounds?.coordinates ?? [];
  const valid = coords.filter(
    (c): c is { latitude: number; longitude: number } =>
      typeof c.latitude === "number" && typeof c.longitude === "number",
  );
  if (valid.length >= 3) return valid.map((c) => [c.longitude, c.latitude]);
  const { centerLatitude: lat, centerLongitude: lon, coverageRadiusKm: km } = region;
  if (lat != null && lon != null && km != null && km > 0) {
    return circlePolygon({ latitude: lat, longitude: lon }, km * 1000);
  }
  return undefined;
}
