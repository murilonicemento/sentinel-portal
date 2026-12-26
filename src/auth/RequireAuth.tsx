import { useEffect, type ReactNode } from "react";
import { useAuth } from "react-oidc-context";
import { Navigate } from "@tanstack/react-router";
import { decodeAccessToken, hasPlatformRead } from "./claims";
import { redirectToLogin } from "./oidc";
import { FullPageMessage } from "@/components/FullPageMessage";

/** Redireciona ao login sem sessão e manda para /unauthorized sem Platform.Read. */
export function RequireAuth({ children }: { children: ReactNode }) {
  const auth = useAuth();
  const signedIn = auth.isAuthenticated && !!auth.user && !auth.user.expired;

  useEffect(() => {
    if (!auth.isLoading && !signedIn && !auth.activeNavigator && !auth.error) {
      void redirectToLogin();
    }
  }, [auth.isLoading, signedIn, auth.activeNavigator, auth.error]);

  if (auth.error) {
    return (
      <FullPageMessage
        title="Não foi possível entrar"
        description="O servidor de login não respondeu como esperado. Tente de novo."
        action={{ label: "Entrar", onClick: () => void redirectToLogin() }}
      />
    );
  }
  if (auth.isLoading || !signedIn) return <FullPageMessage title="Entrando…" loading />;

  if (!hasPlatformRead(decodeAccessToken(auth.user?.access_token)))
    return <Navigate to="/unauthorized" replace />;

  return <>{children}</>;
}
