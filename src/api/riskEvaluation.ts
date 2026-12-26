import { keepPreviousData, useQuery } from "@tanstack/react-query";
import type { components, paths } from "./generated/risk-evaluation";
import { serviceClient, toPaged, unwrap } from "./client";

export type RiskEvaluation = NonNullable<components["schemas"]["RiskEvaluationDto"]>;

const api = serviceClient<paths>();

export const useEvaluations = (
  cell: { latitude: number; longitude: number } | null,
  page: number,
  pageSize: number,
) =>
  useQuery({
    queryKey: ["risk-evaluation", "cell", cell, page, pageSize],
    enabled: !!cell,
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const { data } = await api.GET("/api/v1/risk-evaluation/evaluations", {
        params: { query: { latitude: cell!.latitude, longitude: cell!.longitude, page, pageSize } },
      });
      return toPaged<RiskEvaluation>(unwrap(data));
    },
  });

export const useEvaluation = (id: string | undefined) =>
  useQuery({
    queryKey: ["risk-evaluation", "one", id],
    enabled: !!id,
    queryFn: async () => {
      const { data } = await api.GET("/api/v1/risk-evaluation/evaluations/{id}", {
        params: { path: { id: id! } },
      });
      return unwrap(data) as RiskEvaluation;
    },
  });
