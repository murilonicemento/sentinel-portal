import { lazy, Suspense } from "react";
import type { MiniMapProps } from "./MiniMap";
import { Skeleton } from "../ui/skeleton";

const MiniMap = lazy(() => import("./MiniMap"));

export function LazyMiniMap(props: MiniMapProps) {
  return (
    <Suspense fallback={<Skeleton className="w-full" />}>
      <MiniMap {...props} />
    </Suspense>
  );
}

/** Anel [lon, lat] de uma região do catálogo: os bounds, ou um círculo pelo raio de cobertura. */
export { regionRing } from "./regionRing";
