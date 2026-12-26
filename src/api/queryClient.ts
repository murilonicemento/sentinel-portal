import { QueryClient } from "@tanstack/react-query";
import { shouldRetry } from "./errors";

export const STALE_TIME = 30_000;
export const LONG_STALE_TIME = 5 * 60_000;

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: STALE_TIME,
        refetchOnWindowFocus: false,
        retry: shouldRetry,
      },
    },
  });
}
