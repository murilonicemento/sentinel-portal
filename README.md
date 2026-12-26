# Sentinel · Portal da plataforma

SPA **somente leitura** para o operador da plataforma Sentinel: tenants, planos, eventos detectados, alertas e
entregas, mapa, catálogo e avaliações de risco, relatórios e auditoria de todos os tenants. O acesso exige o papel
`Platform.Read` (ADR-0022 do repositório `sentinel`). A especificação completa está em
[`docs/portal-plataforma.md`](docs/portal-plataforma.md).

React 19 · TypeScript 5 (strict) · Vite 6 · TanStack Router, Query e Table · Tailwind CSS 4 com primitivas no estilo
shadcn/ui · Recharts · MapLibre GL · oidc-client-ts · openapi-fetch · Vitest, MSW e Playwright.

## Rodar localmente

1. Suba o backend no repositório `sentinel` (guia, seção 5.1). O realm precisa ter o client `sentinel-portal` e o
   usuário `sentinel-platform-reader`.
2. No portal:

   ```bash
   pnpm install
   cp .env.example .env
   pnpm dev            # http://localhost:5173: porta fixa, é a única aceita pelo client do Keycloak
   ```

   O Vite repassa `/gateway` para o api-gateway em `http://localhost:7000`. As APIs não têm CORS, então o navegador
   sempre fala com a mesma origem.

| Variável              | Exemplo                                 | Observação                    |
| --------------------- | --------------------------------------- | ----------------------------- |
| `VITE_OIDC_AUTHORITY` | `http://localhost:8081/realms/sentinel` | obrigatória                   |
| `VITE_OIDC_CLIENT_ID` | `sentinel-portal`                       | obrigatória                   |
| `VITE_API_BASE`       | `/gateway/v1`                           | obrigatória, começa com `/`   |
| `VITE_GRAFANA_URL`    | `http://localhost:3000`                 | opcional; vira o link no topo |

Nenhuma variável `VITE_*` pode conter segredo: tudo vai para o navegador. A aplicação não abre se faltar alguma.

## Painel analítico e tema

- **Painel analítico** (`/analytics?days=7|30|90`): indicadores e gráficos de todos os tenants ativos no período:
  eventos por dia e por tipo, alertas por severidade e por região, entregas por canal e por tenant, escalonamento e
  status das janelas, uso da cota e tenants por plano. Não há endpoint global de relatórios: o painel soma o
  `analytics` de cada tenant ativo (até 50, no máximo 4 chamadas por vez, em cache por 5 minutos). Cada gráfico tem
  "Ver como tabela".
- **Tema escuro:** o botão do cabeçalho alterna entre claro e escuro. Sem escolha salva, o primeiro tema é o do
  sistema. A escolha fica no `localStorage` (`sentinel:theme`), e `public/theme.js` aplica o tema antes da primeira
  pintura (arquivo externo por causa da CSP). As cores das séries no escuro são os mesmos matizes, em passos
  validados para a superfície escura.

## Testar sem o backend: `pnpm dev:mock`

```bash
pnpm dev:mock       # http://localhost:5173
```

Sobe o portal com uma API falsa e um Keycloak falso, sem o compose:

- **Login:** o fluxo OIDC real (PKCE, callback, volta para a página de origem, renovação pelo refresh token a cada
  5 minutos e logout) roda contra um Keycloak falso (`mocks/vitePlugin.ts`). A tela de login deixa escolher o
  perfil: só `Platform.Read`, com papéis de escrita (mostra o aviso) ou sem `Platform.Read` (cai em
  `/unauthorized`).
- **API:** o MSW responde todas as rotas de leitura do `/gateway/v1` com dados determinísticos e horários relativos
  a agora (`src/mocks/`). A API falsa aplica as regras do backend: paginação de 1 a 50, `region` ou `status` nos
  alertas, `X-Tenant-Id` e no máximo 90 dias na auditoria, validação das buscas geográficas e 403 em qualquer
  escrita.
- **Cenários:** escolha na tela de login ou no seletor do canto da tela. São quatro: normal; lento (1,5 a 3 s por
  resposta); instável (500 e 429 aleatórios, para ver os erros, o `traceId` e a repetição); e vazio (nenhum dado).

O modo só existe em `vite --mode mock`. O `pnpm build` não leva nada dele para o `dist/`.

## Scripts

| Comando               | O que faz                                                                   |
| --------------------- | --------------------------------------------------------------------------- |
| `pnpm dev`            | servidor de desenvolvimento                                                 |
| `pnpm build`          | regera os tipos da API, roda o `tsc` e gera `dist/`                         |
| `pnpm typecheck`      | `tsc -b`                                                                    |
| `pnpm lint`           | ESLint                                                                      |
| `pnpm test`           | Vitest (unidade e componente, com MSW servindo os exemplos dos contratos)   |
| `pnpm test:e2e`       | Playwright contra o compose (veja abaixo)                                   |
| `pnpm api:types`      | `contracts/*.v1.json` → `src/api/generated/*.ts`                            |
| `pnpm contracts:sync` | copia `../sentinel/docs/openapi/*.v1.json` para `contracts/` e regera tipos |

## Contratos da API

`contracts/` é uma cópia de `docs/openapi/*.v1.json` do repositório `sentinel`, a fonte de verdade dos tipos
(ADR-0018). Depois de atualizar os contratos (`pnpm contracts:sync`), revise o diff de `src/api/generated/`: o
`tsc` falha se uma rota ou um campo usado sumir. Os mocks dos testes vêm dos exemplos desses mesmos arquivos
(`src/test/contracts.ts`), então não divergem do backend.

Alguns DTOs marcam como opcionais campos que o guia trata como sempre presentes (por exemplo `id` de avaliação e de
registro de auditoria, `regionCode`, `mainPoint`). As telas usam fallbacks em vez de assumir esses campos.

## Testes ponta a ponta

Com o compose do `sentinel` no ar:

```bash
pnpm exec playwright install chromium
E2E_PASSWORD=<KEYCLOAK_DEV_USER_PASSWORD> pnpm test:e2e
# opcional, para o caso sem Platform.Read:
E2E_NO_ROLE_USER=<usuário> E2E_NO_ROLE_PASSWORD=<senha> pnpm test:e2e
```

Sem `E2E_PASSWORD`, os testes são pulados.

## Implantação

```bash
docker build -t sentinel-portal .
docker run -p 8080:8080 \
  -e PORTAL_OIDC_AUTHORITY=https://sso.example.com/realms/sentinel \
  -e PORTAL_API_GATEWAY_URL=http://api-gateway:8080 \
  -e PORTAL_GRAFANA_URL=https://grafana.example.com \
  sentinel-portal
```

- A imagem é a mesma em todos os ambientes. Na subida, `docker/40-portal-config.sh` gera `/config.js` com
  `PORTAL_OIDC_AUTHORITY`, `PORTAL_OIDC_CLIENT_ID` (padrão `sentinel-portal`), `PORTAL_API_BASE` (padrão
  `/gateway/v1`) e `PORTAL_GRAFANA_URL`. Esses valores vencem os do build.
- `nginx.conf` é um template: a CSP libera `connect-src` só para a própria origem, o Keycloak (a origem de
  `PORTAL_OIDC_AUTHORITY`) e os tiles do OpenStreetMap. O nginx roda sem root na porta 8080, e a subida falha se o
  host de `PORTAL_API_GATEWAY_URL` não resolver.
- Fora do ambiente local, sirva por HTTPS e crie um client do Keycloak com as URLs desse ambiente. Não reutilize as
  de `localhost`.
- O rate limit do gateway é por IP: atrás do nginx, todos os usuários do portal dividem 300 requisições por minuto.
- Os tiles vêm de `tile.openstreetmap.org`. Para tráfego real, respeite a política de uso deles ou use um servidor
  de tiles próprio (`src/components/map/style.ts`).

## Lacunas do backend

Enquanto a API não oferece estes recursos (guia, seção 12), o portal se vira assim:

- **Filtros de tenant, tipo e domínio em eventos detectados:** valem só para a página carregada, e a tela avisa.
- **Busca de evento por id:** o link "ver em eventos" de um sinal abre a lista e avisa quando o evento não está na
  página.
- **Listagem de alertas sem filtro:** a lista começa em `status=Triggered`.
- **Listagem geral de notificações:** a consulta é por `eventId` ou pelo id da janela de alerta, que gera os três
  níveis.
- **GET de plano por id:** o nome do plano vem da lista de planos em cache.
- **Momento do escalonamento:** a janela não informa quando escalonou; a linha do tempo mostra só o nível.

## CI

`.github/workflows/ci.yml` roda em todo PR e em push na `main`:

- **check:**
  - confere que `src/api/generated/` está em dia com `contracts/`;
  - roda typecheck, ESLint, Prettier, Vitest e o build;
  - falha se código do modo mock entrar no `dist/`.
- **docker:** builda a imagem, sobe o container e confere a CSP com a origem do Keycloak, o `config.js` gerado e sem
  cache, o fallback da SPA e o tipo do `.mjs` do worker do MapLibre.

Os testes E2E (Playwright) não rodam na CI, porque precisam do compose do sentinel.
