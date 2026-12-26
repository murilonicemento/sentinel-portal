import type { StyleSpecification } from "maplibre-gl";

/**
 * Estilo sem chave de API: tiles raster do OpenStreetMap. Respeite a política de uso deles
 * (https://operations.osmfoundation.org/policies/tiles/); para tráfego alto, use um servidor de tiles próprio.
 */
const OSM_STYLE: StyleSpecification = {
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

/**
 * No tema escuro, os mesmos tiles com o brilho invertido e menos saturação (não há tiles escuros sem
 * chave de API). O matiz gira 180° para a água continuar azulada depois da inversão.
 */
const OSM_DARK_STYLE: StyleSpecification = {
  ...OSM_STYLE,
  layers: [
    {
      id: "osm",
      type: "raster",
      source: "osm",
      paint: {
        "raster-brightness-min": 0.92,
        "raster-brightness-max": 0.08,
        "raster-hue-rotate": 180,
        "raster-saturation": -0.55,
        "raster-contrast": 0.1,
      },
    },
  ],
};

export const mapStyleFor = (theme: "light" | "dark") => (theme === "dark" ? OSM_DARK_STYLE : OSM_STYLE);

/** Centro padrão: Brasil. */
export const DEFAULT_VIEW = { latitude: -15.8, longitude: -47.9, zoom: 3.5 };
