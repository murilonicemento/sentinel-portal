import "./maplibre";
import Map, { Layer, Marker, NavigationControl, Source } from "react-map-gl/maplibre";
import type { FeatureCollection } from "geojson";
import { mapStyleFor } from "./style";
import { useTheme } from "@/components/ThemeToggle";

export interface MiniMapProps {
  point?: { latitude: number; longitude: number };
  /** Anel [lon, lat] (região do catálogo). */
  polygon?: [number, number][];
  label?: string;
  height?: number;
}

/** Mapa pequeno e estático de um ponto ou de uma região. Carregado sob demanda (MapLibre é grande). */
export default function MiniMap({ point, polygon, label, height = 240 }: MiniMapProps) {
  const theme = useTheme();
  const ring = polygon && polygon.length >= 3 ? polygon : undefined;
  const lons = ring?.map((p) => p[0]) ?? [];
  const lats = ring?.map((p) => p[1]) ?? [];
  const bounds = ring
    ? ([Math.min(...lons), Math.min(...lats), Math.max(...lons), Math.max(...lats)] as [
        number,
        number,
        number,
        number,
      ])
    : undefined;
  const data: FeatureCollection | undefined = ring
    ? {
        type: "FeatureCollection",
        features: [
          {
            type: "Feature",
            properties: {},
            geometry: { type: "Polygon", coordinates: [[...ring, ring[0]!]] },
          },
        ],
      }
    : undefined;

  return (
    <div
      className="overflow-hidden rounded-md border"
      style={{ height }}
      role="img"
      aria-label={label ?? "Mapa"}
    >
      <Map
        mapStyle={mapStyleFor(theme)}
        initialViewState={
          bounds
            ? { bounds, fitBoundsOptions: { padding: 24 } }
            : { latitude: point?.latitude ?? 0, longitude: point?.longitude ?? 0, zoom: point ? 9 : 1 }
        }
        attributionControl={{ compact: true }}
        cooperativeGestures
      >
        <NavigationControl position="top-right" showCompass={false} />
        {data && (
          <Source id="area" type="geojson" data={data}>
            <Layer id="area-fill" type="fill" paint={{ "fill-color": "#257de0", "fill-opacity": 0.15 }} />
            <Layer id="area-line" type="line" paint={{ "line-color": "#1757ac", "line-width": 2 }} />
          </Source>
        )}
        {point && <Marker latitude={point.latitude} longitude={point.longitude} color="#ec4647" />}
      </Map>
    </div>
  );
}
