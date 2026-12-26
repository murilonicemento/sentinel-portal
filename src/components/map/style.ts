import type { StyleSpecification } from "maplibre-gl";

/**
 * Estilo sem chave de API: tiles raster do OpenStreetMap. Respeite a política de uso deles
 * (https://operations.osmfoundation.org/policies/tiles/); para tráfego alto, use um servidor de tiles próprio.
 */
export const OSM_STYLE: StyleSpecification = {
  version: 8,
  sources: {
    osm: {
      type: "raster",
      tiles: ["https://tile.openstreetmap.org/{z}/{x}/{y}.png"],
      tileSize: 256,
      maxzoom: 19,
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    },
  },
  layers: [{ id: "osm", type: "raster", source: "osm" }],
};

/** Centro padrão: Brasil. */
export const DEFAULT_VIEW = { latitude: -15.8, longitude: -47.9, zoom: 3.5 };
