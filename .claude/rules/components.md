---
paths:
  - "src/components/**/*.tsx"
  - "src/features/**/*.tsx"
---

# Componentes

Antes de criar, reuse o que existe:

| Necessidade                 | Use                                                                              |
| --------------------------- | -------------------------------------------------------------------------------- |
| Lista paginada              | `DataTable` (paginação do servidor; já trata carregando, vazio e erro)           |
| Status, nível, cota         | `StatusBadge` (rótulo pt-BR e tom por valor; um valor novo entra nos mapas dele) |
| Id                          | `ShortId` (8 caracteres, tooltip e copiar)                                       |
| Instante                    | `DateTime` (fuso de São Paulo, ou o `timeZone` do tenant)                        |
| Tenant por id               | `TenantName`                                                                     |
| Erro e vazio fora de tabela | `ErrorState` (traceId e "Tentar de novo"), `EmptyState`                          |
| Erro de campo de um 400     | `fieldErrors(error, "campo")` no `Field`                                         |
| Filtro                      | `Field` + `Select`/`Input` de `ui/input`                                         |
| Detalhe lateral             | `Sheet`                                                                          |
| JSON externo                | `JsonView`                                                                       |
| Título da tela              | `PageHeader`                                                                     |
| Número                      | `Stat`                                                                           |

- Toda visão de dados trata os quatro estados: carregando (skeleton, sem bloquear a página), vazio (mensagem específica: "Nenhum alerta disparado agora"), erro e sucesso.
- Textos vêm prontos em pt-BR no JSX. Números, datas e scores passam por `src/lib/format.ts`; não chame `toLocaleString` direto.
- Colunas do `DataTable` ficam em `useMemo` com as dependências reais.
- Componentes exportados com `export function`, em PascalCase; o arquivo tem o nome do componente principal.
- Mapas (MapLibre) entram por `lazy()`, para ficar fora do bundle inicial: o módulo do mapa tem `export default` (a única exceção) e um wrapper com `Suspense` o expõe (veja `components/map/LazyMiniMap.tsx`).
