import "@/components/map/maplibre";
import Map, { Layer, Marker, NavigationControl, Popup, Source, type MapRef } from "react-map-gl/maplibre";
import type { Feature, FeatureCollection } from "geojson";
import { useEffect, useMemo, useRef, useState } from "react";
import type { GeospatialEvent } from "@/api/geospatial";
import type { Region } from "@/api/riskCatalog";
import { regionRing } from "@/components/map/regionRing";
import { DEFAULT_VIEW, mapStyleFor } from "@/components/map/style";
import { useTheme } from "@/components/ThemeToggle";
import { formatDateTime } from "@/lib/format";
import { circlePolygon, type LatLon } from "@/lib/geo";

import { REGION_RAMP, type DrawMode } from "./mapShared";
import { cn } from "@/lib/cn";

export interface MapViewProps {
  regions: Region[];
  triggeredByRegion: Map<string, number>;
  showRegions: boolean;
  results: GeospatialEvent[];
  showResults: boolean;
  mode: DrawMode;
  radiusCenter: LatLon | null;
  radiusMeters: number;
  polygon: LatLon[];
  inspectedPoint: LatLon | null;
  focusRegion?: string;
  initialView?: { latitude: number; longitude: number; zoom: number };
  onMapClick: (p: LatLon) => void;
  selectedResult?: string;
  onSelectResult: (collectionId: string) => void;
}

const asRing = (pts: LatLon[]) => pts.map((p) => [p.longitude, p.latitude] as [number, number]);

export default function MapView(props: MapViewProps) {
  const theme = useTheme();
  const {
    regions,
    triggeredByRegion,
    showRegions,
    results,
    showResults,
    mode,
    radiusCenter,
    radiusMeters,
    polygon,
    inspectedPoint,
    focusRegion,
    initialView,
    onMapClick,
    selectedResult,
    onSelectResult,
  } = props;
  const mapRef = useRef<MapRef>(null);
  const [hover, setHover] = useState<{ lon: number; lat: number; code: string; count: number } | null>(null);

  const regionData = useMemo<FeatureCollection>(() => {
    const features: Feature[] = [];
    for (const r of regions) {
      const ring = regionRing(r);
      if (!ring) continue;
      const count = r.regionCode ? (triggeredByRegion.get(r.regionCode) ?? 0) : 0;
      const color = [...REGION_RAMP].reverse().find((s) => count >= s.min)!.color;
      features.push({
        type: "Feature",
        properties: { code: r.regionCode, count, color },
        geometry: { type: "Polygon", coordinates: [[...ring, ring[0]!]] },
      });
    }
    return { type: "FeatureCollection", features };
  }, [regions, triggeredByRegion]);

  const drawData = useMemo<FeatureCollection>(() => {
    const features: Feature[] = [];
    if (mode === "radius" && radiusCenter && radiusMeters > 0) {
      features.push({
        type: "Feature",
        properties: {},
        geometry: { type: "Polygon", coordinates: [circlePolygon(radiusCenter, radiusMeters)] },
      });
    }
    if (mode === "polygon" && polygon.length >= 2) {
      const ring = asRing(polygon);
      features.push({
        type: "Feature",
        properties: {},
        geometry:
          polygon.length >= 3
            ? { type: "Polygon", coordinates: [[...ring, ring[0]!]] }
            : { type: "LineString", coordinates: ring },
      });
    }
    return { type: "FeatureCollection", features };
  }, [mode, radiusCenter, radiusMeters, polygon]);

  // Foco numa região vinda da URL (?region=).
  useEffect(() => {
    if (!focusRegion) return;
    const r = regions.find((x) => x.regionCode === focusRegion);
    const ring = r && regionRing(r);
    if (!ring || !mapRef.current) return;
    const lons = ring.map((p) => p[0]);
    const lats = ring.map((p) => p[1]);
    mapRef.current.fitBounds([Math.min(...lons), Math.min(...lats), Math.max(...lons), Math.max(...lats)], {
      padding: 48,
      duration: 0,
    });
  }, [focusRegion, regions]);

  return (
    <Map
      ref={mapRef}
      mapStyle={mapStyleFor(theme)}
      initialViewState={initialView ?? DEFAULT_VIEW}
      style={{ width: "100%", height: "100%" }}
      cursor={mode === "inspect" ? "pointer" : "crosshair"}
      interactiveLayerIds={showRegions ? ["regions-fill"] : []}
      onClick={(e) => onMapClick({ latitude: e.lngLat.lat, longitude: e.lngLat.lng })}
      onMouseMove={(e) => {
        const f = e.features?.[0];
        setHover(
          f
            ? {
                lon: e.lngLat.lng,
                lat: e.lngLat.lat,
                code: String(f.properties?.code),
                count: Number(f.properties?.count),
              }
            : null,
        );
      }}
      onMouseLeave={() => setHover(null)}
      attributionControl={{ compact: true }}
    >
      <NavigationControl position="top-right" />
      {showRegions && (
        <Source id="regions" type="geojson" data={regionData}>
          <Layer
            id="regions-fill"
            type="fill"
            paint={{ "fill-color": ["get", "color"], "fill-opacity": 0.45 }}
          />
          <Layer id="regions-line" type="line" paint={{ "line-color": "#0e3d7e", "line-width": 1.5 }} />
        </Source>
      )}
      {/* Rótulos como HTML: o estilo raster não tem glyphs para camadas de texto. */}
      {showRegions &&
        regions.map((r) =>
          r.centerLatitude != null && r.centerLongitude != null ? (
            <Marker
              key={r.regionId}
              latitude={r.centerLatitude}
              longitude={r.centerLongitude}
              anchor="center"
              style={{ pointerEvents: "none" }}
            >
              <span className="rounded bg-surface/85 px-1 text-[11px] font-medium text-foreground shadow-sm">
                {r.regionCode}
              </span>
            </Marker>
          ) : null,
        )}
      <Source id="draw" type="geojson" data={drawData}>
        <Layer
          id="draw-fill"
          type="fill"
          filter={["==", ["geometry-type"], "Polygon"]}
          paint={{ "fill-color": "#f47230", "fill-opacity": 0.15 }}
        />
        <Layer
          id="draw-line"
          type="line"
          paint={{ "line-color": "#c2410c", "line-width": 2, "line-dasharray": [2, 1] }}
        />
      </Source>
      {mode === "radius" && radiusCenter && (
        <Marker latitude={radiusCenter.latitude} longitude={radiusCenter.longitude} color="#c2410c" />
      )}
      {mode === "polygon" &&
        polygon.map((p, i) => (
          <Marker key={i} latitude={p.latitude} longitude={p.longitude}>
            <span className="block size-3 rounded-full border-2 border-white bg-[var(--color-series-2)] shadow" />
          </Marker>
        ))}
      {showResults &&
        results.map((r, i) => {
          const lat = r.mainPoint?.latitude;
          const lon = r.mainPoint?.longitude;
          if (lat == null || lon == null) return null;
          return (
            <Marker key={`${r.collectionId}-${i}`} latitude={lat} longitude={lon} anchor="center">
              <button
                type="button"
                aria-label={`Resultado ${r.operationType} em ${formatDateTime(r.timestamp)}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectResult(r.collectionId);
                }}
                aria-pressed={selectedResult === r.collectionId}
                className={cn(
                  "block size-3.5 cursor-pointer rounded-full border-2 border-white bg-[var(--color-series-1)] shadow transition-transform hover:scale-125 focus-visible:outline-offset-2",
                  // Selecionado: maior e com anel, sem trocar de cor (vermelho é reservado a estado crítico).
                  selectedResult === r.collectionId && "size-5 ring-3 ring-[var(--color-series-1)]/40",
                )}
              />
            </Marker>
          );
        })}
      {inspectedPoint && mode === "inspect" && (
        <Marker latitude={inspectedPoint.latitude} longitude={inspectedPoint.longitude} color="#6a4ce2" />
      )}
      {hover && (
        <Popup longitude={hover.lon} latitude={hover.lat} closeButton={false} offset={12} className="text-xs">
          <strong>{hover.code}</strong>
          <br />
          {hover.count} alerta(s) disparado(s)
        </Popup>
      )}
    </Map>
  );
}
