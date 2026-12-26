import { QueryClientProvider } from "@tanstack/react-query";
import { createMemoryHistory, createRouter, RouterProvider } from "@tanstack/react-router";
import { render } from "@testing-library/react";
import { createQueryClient } from "@/api/queryClient";
import { Toaster } from "@/components/ui/toast";
import { TooltipProvider } from "@/components/ui/tooltip";
import { routeTree } from "@/routes/router";

/** Renderiza a aplicação inteira (rotas reais, com validação dos filtros da URL) a partir de `url`. */
export function renderApp(url: string) {
  const queryClient = createQueryClient();
  // Nos testes, sem retentativas: o comportamento de retry é testado à parte.
  queryClient.setDefaultOptions({ queries: { ...queryClient.getDefaultOptions().queries, retry: false } });
  const router = createRouter({ routeTree, history: createMemoryHistory({ initialEntries: [url] }) });
  const utils = render(
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <RouterProvider router={router} />
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>,
  );
  return { ...utils, router, queryClient };
}
