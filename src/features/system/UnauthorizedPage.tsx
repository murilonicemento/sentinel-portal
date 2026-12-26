import { useAuth } from "react-oidc-context";
import { FullPageMessage } from "@/components/FullPageMessage";

/** Sem Platform.Read: nenhuma API é chamada daqui. */
export function UnauthorizedPage() {
  const auth = useAuth();
  return (
    <FullPageMessage
      title="Acesso não autorizado"
      description="Seu usuário não tem o papel Platform.Read, necessário para usar o portal da plataforma. Peça o acesso ao administrador ou entre com outro usuário."
      action={{
        label: "Sair",
        onClick: () => void (auth.isAuthenticated ? auth.signoutRedirect() : (window.location.href = "/")),
      }}
    />
  );
}
