---
name: frontend-testing
description: Cria ou melhora testes do portal com as ferramentas do projeto — Vitest e Testing Library para unidades e componentes, MSW com os exemplos de contracts/ para a API e Playwright para ponta a ponta. Use para escrever testes, cobrir um bug com um teste ou revisar a cobertura de uma tela.
argument-hint: "[arquivo, tela ou comportamento]"
---

# Testes do frontend

Alvo: $ARGUMENTS. Configuração: bloco `test` de `vite.config.ts` (jsdom, `globals`, `src/test/setup.ts`, arquivos `src/**/*.test.{ts,tsx}` ao lado do código) e `playwright.config.ts` com `tests/e2e/`. Leia os testes vizinhos e os utilitários de `src/test/` antes de criar um novo.

## 1. Escolher o nível

| O que muda                                       | Nível                                                 |
| ------------------------------------------------ | ----------------------------------------------------- |
| Função pura em `src/lib/` ou `src/api/errors.ts` | unidade (Vitest), sem DOM                             |
| Tela ou componente com dados                     | componente: Testing Library + MSW                     |
| Login, renovação do token, navegação entre telas | ponta a ponta: Playwright contra o compose (guia §14) |

## 2. Escrever

- **Mocks da API** com MSW nos caminhos do gateway (`/gateway/v1/...`), usando o `example` da operação em `contracts/<serviço>.v1.json`, para o mock não divergir do backend. Não use `vi.mock` no cliente HTTP.
- **Casos por tela** (guia §14): sucesso, vazio, `400` com `errors` no campo, `403`, `404` no detalhe, `429` com `Retry-After` e `500` com `traceId`.
- **Consultas** pelo que o usuário vê: `getByRole`, `getByLabelText`, `findByText`. Nada de seletor por classe ou `data-testid` se houver papel ou rótulo.
- **Interação** com `userEvent`. Confira o efeito na URL (filtro e página) quando a tela guarda estado nela.
- **Datas:** fixe o relógio (`vi.setSystemTime`) e confira o texto no fuso `America/Sao_Paulo`.
- **Casos de borda** que já deram bug aqui: coordenada negativa truncada (`-22,9` → `-22`), `eventId` com `:` codificado no caminho, `tenantId: null` (janela de plataforma), página além de `totalPages`.

## 3. Rodar

`pnpm test <arquivo>` durante o trabalho e `pnpm test` no fim. Um teste tem que falhar sem a mudança que ele cobre: quebre o código temporariamente, confira que falha e desfaça. Informe os comandos e os resultados reais; teste instável é relatado como instável, não repetido até passar.
