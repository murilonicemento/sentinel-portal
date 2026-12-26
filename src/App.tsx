import { QueryClientProvider } from "@tanstack/react-query";
import { RouterProvider } from "@tanstack/react-router";
import { AuthProvider } from "react-oidc-context";
import type { User } from "oidc-client-ts";
import { safeReturnTo, userManager } from "./auth/oidc";
import { createQueryClient } from "./api/queryClient";
import { createAppRouter } from "./routes/router";
import { Toaster } from "./components/ui/toast";
import { TooltipProvider } from "./components/ui/tooltip";

const queryClient = createQueryClient();
const router = createAppRouter();

/** Depois do login, volta para a página de origem guardada no state. */
function onSigninCallback(user: User | void) {
  void router.navigate({ to: safeReturnTo(user ? user.state : undefined), replace: true });
}

export function App() {
  return (
    <AuthProvider userManager={userManager} onSigninCallback={onSigninCallback}>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <RouterProvider router={router} />
          <Toaster />
        </TooltipProvider>
      </QueryClientProvider>
    </AuthProvider>
  );
}
