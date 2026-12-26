import { keepPreviousData, useQuery } from "@tanstack/react-query";
import type { components, paths } from "./generated/channels";
import { serviceClient, toPaged, unwrap } from "./client";

export type DeliveryAttempt = components["schemas"]["DeliveryAttemptDTO"];

/** Canais de notificação, na ordem fixa que também dá a cor de cada um nos gráficos. */
export const NOTIFICATION_CHANNELS = ["Sms", "Email", "Push", "Mqtt", "WhatsApp", "Siren"] as const;

const api = serviceClient<paths>();

export const useDeliveryAttempts = (eventId: string | undefined, page = 1, pageSize = 10) =>
  useQuery({
    queryKey: ["delivery-attempts", eventId, page, pageSize],
    enabled: !!eventId,
    queryFn: async () => {
      // openapi-fetch codifica o parâmetro de caminho (encodeURIComponent).
      const { data } = await api.GET("/api/v1/channels/notifications/{eventId}/attempts", {
        params: { path: { eventId: eventId! }, query: { page, pageSize } },
      });
      return toPaged<DeliveryAttempt>(unwrap(data));
    },
    placeholderData: keepPreviousData,
  });
