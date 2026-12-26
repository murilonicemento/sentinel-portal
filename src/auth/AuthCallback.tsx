import { useAuth } from "react-oidc-context";
import { Navigate } from "@tanstack/react-router";
import { redirectToLogin } from "./oidc";
import { FullPageMessage } from "@/components/FullPageMessage";

/**
 * /auth/callback. O AuthProvider (main.tsx) troca o code pelo token e, em `onSigninCallback`,
 * volta para a página de origem; aqui só mostramos o andamento ou a falha.
 */
export function AuthCallback() {
  const auth = useAuth();

  if (auth.error) {
    return (
      <FullPageMessage
        title="O login não foi concluído"
        description="A resposta do servidor de login expirou ou é inválida."
        action={{ label: "Entrar de novo", onClick: () => void redirectToLogin("/") }}
      />
    );
  }
  // Callback aberto sem code (ex.: botão voltar) com sessão válida: vai para o início.
  if (!auth.isLoading && auth.isAuthenticated && !window.location.search.includes("code=")) {
    return <Navigate to="/" replace />;
  }
  return <FullPageMessage title="Concluindo o login…" loading />;
}
