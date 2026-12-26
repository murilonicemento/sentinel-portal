---
paths:
  - "src/**/*"
  - "index.html"
  - "public/**/*"
  - "vite.config.ts"
  - "nginx.conf"
  - "docker/**/*"
---

# Segurança no navegador

Base: guia §13. Restrições ao escrever código:

- **Tokens:** só o `oidc-client-ts` lida com eles, no `sessionStorage` (`auth/oidc.ts`). Nunca grave token em `localStorage`, cookie, URL, log, `console` ou mensagem de erro.
- **HTTP:** sempre por `serviceClient`/`authFetch` (ou `downloadFile` para arquivos). Não use `fetch` direto para a API, nem `<a href>` para downloads (não leva o `Authorization`).
- **Dados externos** (`payload`, `metadata`, `errorMessage`, `detail`) são texto: JSX normal ou `JsonView`. `dangerouslySetInnerHTML` é proibido (o ESLint recusa). Não use `innerHTML`, `eval`, `new Function` nem `href` montado com dados da API sem validar o esquema (`https:` ou caminho interno).
- **Erros:** mostre `title`, `detail` e `traceId` via `ApiError`; nunca o corpo bruto da resposta.
- **Redirecionamentos:** destinos vindos de state ou URL passam por `safeReturnTo` (só caminhos da mesma origem).
- **Configuração:** tudo que começa com `VITE_` e `public/config.js` vai para o navegador. Nada de segredo ali.
- **Terceiros:** nenhum script, fonte, analytics ou rastreamento de erros externo. Uma origem nova (tiles, Keycloak de outro ambiente) entra também na CSP do nginx (`connect-src`, `img-src`).
- **Autorização** é do backend (401/403). A checagem de `Platform.Read` na SPA só decide o que mostrar; não a trate como proteção.
