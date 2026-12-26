import { keepPreviousData, useQuery } from "@tanstack/react-query";
import type { components, paths } from "./generated/geospatial";
import { serviceClient, toPaged, unwrap } from "./client";

export type GeospatialEvent = components["schemas"]["GeospatialEventDTO"];

const api = serviceClient<paths>();

export type GeoSearch =
  | {
      kind: "radius";
      center: { latitude: number; longitude: number };
      radiusMeters: number;
      tenantId?: string;
    }
  | { kind: "polygon"; polygon: { latitude: number; longitude: number }[]; tenantId?: string };

/** As duas buscas são POST porque recebem uma geometria, mas só leem. */
export const useGeoSearch = (search: GeoSearch | null, page: number, pageSize: number) =>
  useQuery({
    queryKey: ["geospatial", "search", search, page, pageSize],
    enabled: !!search,
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const s = search!;
      const query = { page, pageSize };
      const tenantId = s.tenantId || null;
      const { data } =
        s.kind === "radius"
          ? await api.POST("/api/v1/geospatial/events/search-by-radius", {
              params: { query },
              body: { center: s.center, radiusMeters: s.radiusMeters, tenantId },
            })
          : await api.POST("/api/v1/geospatial/events/search-by-polygon", {
              params: { query },
              body: { polygon: s.polygon, tenantId },
            });
      return toPaged<GeospatialEvent>(unwrap(data));
    },
  });
