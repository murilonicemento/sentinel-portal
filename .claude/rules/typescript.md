---
paths:
  - "**/*.{ts,tsx}"
---

# TypeScript

- `strict` e `noUncheckedIndexedAccess` estão ligados: `arr[0]` é `T | undefined`. Trate o `undefined` em vez de usar `!`.
- Tipos da API vêm de `src/api/generated/<serviço>.ts`, por `components["schemas"]["XDTO"]`. Muitos DTOs são `| null` no contrato: exporte um alias com `NonNullable<…>` no arquivo do serviço (`export type Tenant = NonNullable<components["schemas"]["TenantDTO"]>`). Não redeclare à mão a forma de um DTO.
- Não use `any`. Para JSON de formato livre (`payload`, `metadata`), use `unknown` e mostre com `JsonView`.
- Dados de fora do sistema de tipos (URL, variáveis `VITE_*`, `window.__SENTINEL_CONFIG__`) passam por zod antes de serem usados.
- Valores fechados (status, níveis, tipos de evento) ficam em um `as const` no arquivo do serviço (`TENANT_STATUSES`) e são reusados no schema zod e nos selects.
- `!` só em `queryFn` protegida por `enabled: !!x` (padrão de `src/api/*.ts`).
- Use `import type` para importações só de tipo. Não use `enum` do TypeScript.
