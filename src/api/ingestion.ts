import { keepPreviousData, useQuery } from "@tanstack/react-query";
import type { components, paths } from "./generated/ingestion";
import { serviceClient, toPaged, unwrap } from "./client";

export type DetectedEvent = components["schemas"]["DetectedEventDTO"];
export type EventStatistics = NonNullable<components["schemas"]["DetectedEventStatisticsDTO"]>;

const api = serviceClient<paths>();

export const useDetectedEvents = (page: number, pageSize: number) =>
  useQuery({
    queryKey: ["detected-events", page, pageSize],
    queryFn: async () => {
      const { data } = await api.GET("/api/v1/ingestion/detected-events", {
        params: { query: { page, pageSize } },
      });
      return toPaged<DetectedEvent>(unwrap(data));
    },
    placeholderData: keepPreviousData,
  });

export const useEventStatistics = (initialDate?: string, endDate?: string) =>
  useQuery({
    queryKey: ["detected-events", "statistics", initialDate, endDate],
    queryFn: async () => {
      const { data } = await api.GET("/api/v1/ingestion/detected-events/statistics", {
        params: { query: { initialDate, endDate } },
      });
      return unwrap(data) as EventStatistics;
    },
    placeholderData: keepPreviousData,
  });
