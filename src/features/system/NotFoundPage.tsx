import { Link } from "@tanstack/react-router";
import { FullPageMessage } from "@/components/FullPageMessage";

export function NotFoundPage() {
  return (
    <FullPageMessage
      title="Página não encontrada"
      description="O endereço não corresponde a nenhuma tela do portal."
    >
      <Link to="/" className="mt-6 inline-block text-sm text-primary hover:underline">
        Voltar para a visão geral
      </Link>
    </FullPageMessage>
  );
}
