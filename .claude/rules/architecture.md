---
paths:
  - "src/**/*"
---

# Arquitetura

Sentido das dependências (um módulo só importa os da direita):

`routes` → `features` → `components` → `api` → `lib`

- `lib/` é puro: sem React, sem HTTP. Formatação de datas e números, ids, geometria e concorrência ficam aqui.
- `api/` é o único lugar que fala HTTP. Um arquivo por serviço (`tenantsBilling.ts`, `alerts.ts`…) com as funções de busca e os hooks `useX`. Componentes não importam `client.ts` nem `generated/` para fazer chamadas.
- `components/` não conhece telas. `components/ui/` são primitivas sem dados (sem hooks de `api/`).
- `features/<área>/` monta telas. Uma feature só importa outra para embutir uma seção inteira (o detalhe do tenant embute `reports/TenantReports` e a tela de auditoria). Fora isso, o que for compartilhado sobe para `components/` ou `lib/`.
- `@/` é o alias de `src/`. Use-o entre pastas; caminho relativo só dentro da mesma pasta.

## Telas e rotas

- Rotas por código em `src/routes/router.tsx`, todas sob `appRoute` (exige sessão e `Platform.Read`), exceto `/auth/callback` e `/unauthorized`.
- Toda tela com filtro ou paginação tem um schema em `src/routes/search.ts`, passado em `validateSearch`. Os campos são `opt(...)`: um valor inválido na URL vira `undefined`, e o padrão é aplicado no componente.
- A tela lê os filtros com `getRouteApi("/app/<rota>")`, `route.useSearch()` e `route.useNavigate()`. Ao mudar um filtro, volte `page` para `undefined`.
- Uma tela nova precisa de: a rota em `router.tsx`, o schema em `search.ts`, o item em `nav` do `AppShell.tsx` e a seção correspondente do guia (§10).

## Endpoints

- Um endpoint novo primeiro existe em `contracts/` (se não existe, é uma lacuna do backend: guia §12). Use o caminho do contrato (`/api/v1/<serviço>/…`); `toGatewayUrl` troca para `VITE_API_BASE`.
- O contexto de tenant muda por serviço (caminho, cabeçalho `X-Tenant-Id` ou corpo): guia §7.7.
