---
paths:
  - "src/api/**/*.ts"
  - "src/features/**/*.tsx"
  - "src/routes/**/*.ts"
---

# Estado

- **Estado do servidor** só no TanStack Query, por hooks de `src/api/<serviço>.ts`. Não copie dados de query para `useState`.
- **Filtros e paginação** só na URL (schema em `routes/search.ts`). Não guarde em `useState` o que precisa sobreviver a um link ou ao botão voltar.
- **Estado local** (painel aberto, rascunho de um formulário antes de aplicar) em `useState`. Não há store global; não adicione um.

## Queries

- A chave começa pelo recurso e inclui todo parâmetro que muda o resultado: `["tenants", "list", page, pageSize, status]`, `["audit", scope, "records", filters]`.
- Listas paginadas usam `placeholderData: keepPreviousData`.
- Parâmetro obrigatório ausente → `enabled: false` (alertas sem `region` nem `status`, auditoria sem escopo).
- O padrão é `staleTime` de 30 s, sem refetch ao focar a janela (`api/queryClient.ts`). Dados quase estáticos (lista de tenants, planos, regiões, tipos de evento) usam `LONG_STALE_TIME` e um hook `useAll…` com `fetchAllPages`.
- Retentativa e renovação do token já são tratadas (`shouldRetry`, `authFetch`): não adicione `retry` por query nem `try/catch` para 401 ou 429.
- Várias chamadas de uma vez (uma por tenant) passam por `mapWithConcurrency` com limite 4. O gateway aceita 300 requisições por minuto por IP, divididas entre todos os usuários.
