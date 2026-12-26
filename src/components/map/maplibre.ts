import { setWorkerUrl } from "maplibre-gl";
// O MapLibre 6 procura o worker ao lado do próprio módulo (import.meta.url); depois do bundle
// esse caminho não existe. O Vite copia o worker como asset e passamos a URL dele.
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?url";
import "maplibre-gl/dist/maplibre-gl.css";

setWorkerUrl(workerUrl);
