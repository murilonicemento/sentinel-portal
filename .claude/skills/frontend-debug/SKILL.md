---
name: frontend-debug
description: Investiga um bug do portal de forma sistemática — reproduz, isola a camada (URL, query, cliente HTTP, auth, renderização), acha a causa raiz e propõe a correção mínima com um teste que a cobre. Use quando algo mostra dado errado, quebra, fica carregando ou responde 401/403/429 sem explicação.
argument-hint: "[sintoma, tela ou traceId]"
---

# Depuração do frontend

Sintoma: $ARGUMENTS

## 1. Reproduzir

Anote a rota com os parâmetros de busca, o usuário (papéis do token) e o passo a passo. Se houver `traceId`, ele liga a tela ao trace no Grafana (guia §7.4): peça ao usuário o trace em vez de supor o que o backend fez. Sem reprodução, escreva um teste que tente reproduzir (skill `frontend-testing`).

## 2. Isolar a camada

Siga o dado do backend até a tela e pare na primeira camada errada:

| Camada       | O que conferir                                                                                                                       |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------ |
| Contrato     | o campo existe em `contracts/<serviço>.v1.json` com esse nome e tipo (pode ser `null`)                                               |
| Endereço     | `toGatewayUrl` troca `/api/v1` por `VITE_API_BASE`; o contexto de tenant está no lugar certo para o serviço (guia §7.7)              |
| Cliente      | `authFetch`: 401 renova uma vez e redireciona; 429 espera o `Retry-After` e repete uma vez; erro vira `ApiError`                     |
| Query        | a chave inclui todos os parâmetros; `enabled`; `staleTime` servindo dado velho; `keepPreviousData` mostrando a página anterior       |
| URL          | o schema de `routes/search.ts` descarta valores inválidos para `undefined` (`opt(...).catch`): um filtro que "some" costuma ser isso |
| Auth         | `role` e `exp` do token (`auth/claims.ts`); sem `Platform.Read` vai para `/unauthorized`                                             |
| Renderização | fuso (`formatDateTime`), truncamento de coordenadas, `noUncheckedIndexedAccess`                                                      |

Para ver o que a API respondeu sem o navegador, reproduza a chamada num teste com MSW. Não use `curl` com um token real colado na conversa.

## 3. Causa raiz

Escreva a causa em uma frase com `arquivo:linha`. Se a causa é o backend (contrato diferente do comportamento), pare e descreva a divergência com o exemplo: o portal não contorna o backend em silêncio.

## 4. Correção mínima

1. Um teste que falha pelo bug.
2. A menor mudança que o faz passar, na camada da causa, não onde o sintoma aparece.
3. `pnpm test`, `pnpm typecheck` e `pnpm lint`. Relate a causa, a correção e os resultados.
