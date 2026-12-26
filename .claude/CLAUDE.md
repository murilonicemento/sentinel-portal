# Sentinel Portal

SPA **somente leitura** para o operador da plataforma Sentinel (papel `Platform.Read`): tenants, planos,
eventos, alertas, notificações, risco, relatórios e auditoria de todos os tenants. A especificação é
`docs/portal-plataforma.md`; consulte a seção pedida em vez de supor endpoints, campos ou telas.

## Comandos

- `pnpm dev`: Vite em http://localhost:5173 (porta fixa: é a única aceita pelo client do Keycloak), com proxy de `/gateway` para o api-gateway (:7000)
- `pnpm typecheck` · `pnpm lint` · `pnpm test` (Vitest) · `pnpm test:e2e` (Playwright, exige o compose do sentinel)
- `pnpm api:types`: regera `src/api/generated/` a partir de `contracts/`
- `pnpm contracts:sync`: copia os contratos de `../sentinel/docs/openapi` e regera os tipos

## Invariantes

- Nenhuma escrita: só `GET`, mais as duas buscas `POST` do geospatial, que só leem. Nenhum botão de criar, confirmar ou reprocessar, nem desabilitado.
- `src/api/generated/` e `contracts/` não são editados à mão (o hook `protected-files.sh` recusa); nem `.env` e lockfiles.
- Interface em pt-BR; nomes de código em inglês.
- Dependências novas só com aprovação do usuário.

## Mapa

`src/api` (cliente HTTP e hooks do TanStack Query por serviço) · `src/features/<área>` (telas) ·
`src/components` (compartilhados; `ui/` são as primitivas) · `src/routes` (rotas e schemas zod da URL) ·
`src/lib` (funções puras) · `src/auth` (OIDC) · `tests/e2e` (Playwright).

As convenções por área estão em `.claude/rules/` e carregam sozinhas pelo caminho do arquivo.
Hooks: Prettier no arquivo editado; ESLint e typecheck dos arquivos editados no fim do turno.
