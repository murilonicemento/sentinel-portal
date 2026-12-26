---
name: frontend-performance
description: Investiga desempenho do portal com medição — tamanho do bundle e code splitting do build Vite, renderizações a mais, cascatas de requisições e consumo do rate limit do gateway, e Core Web Vitals. Use quando uma tela estiver lenta, o bundle crescer ou houver muitos 429.
argument-hint: "[tela, rota ou sintoma]"
---

# Desempenho do frontend

Alvo: $ARGUMENTS. Meça antes e depois; sem número, não há conclusão.

## 1. Bundle

1. `pnpm exec vite build` e anote o tamanho de cada chunk em `dist/assets` (gzip na saída do Vite).
2. MapLibre e Recharts são os módulos pesados. Confira se só entram por `lazy()` (`grep -rn "maplibre-gl\|react-map-gl\|recharts" src`) e se o chunk inicial não os contém (`grep -l maplibre dist/assets/*.js`).
3. Para achar o que pesa num chunk sem instalar nada: `pnpm exec vite build --sourcemap` e some o tamanho por módulo a partir de `sources` e `sourcesContent` do `.map`, com um script `node -e` temporário fora do repositório. Um plugin de análise é dependência nova: peça aprovação.

## 2. Rede

- Liste as queries que a tela dispara na montagem (hooks de `src/api/` usados por ela e pelos filhos). Calcule as requisições por carregamento: a soma das páginas de `fetchAllPages` mais as chamadas em leque.
- Compare com o limite de 300 requisições por minuto por IP do gateway, dividido entre todos os usuários (guia §7.6). Chamadas em leque precisam de `mapWithConcurrency` (limite 4), teto de itens e `LONG_STALE_TIME`.
- Cascata: uma query que espera outra só para montar a chave. Avalie juntar as duas ou carregar em paralelo.
- Chave de query instável (objeto novo a cada render com conteúdo igual é ok; `Date.now()` dentro da chave não é).

## 3. Renderização

- Colunas, `data` e callbacks passados para `DataTable`, gráficos e mapa precisam de identidade estável (`useMemo` e `useCallback` com as dependências certas).
- Listas e GeoJSON grandes do mapa: monte a geometria uma vez por mudança de dados, não a cada movimento do mapa.
- Com ferramenta de navegador disponível, use o React Profiler ou a aba Performance para confirmar. Sem ela, diga que a conclusão vem da leitura do código.

## 4. Core Web Vitals

LCP, INP e CLS só são medidos com um navegador (Lighthouse ou a aba Performance) contra `pnpm build && pnpm preview`. Sem navegador, relate os riscos encontrados no código (skeleton com altura diferente do conteúdo causa CLS; trabalho síncrono pesado em handler de clique piora o INP) como riscos, não como medidas.

## 5. Relatório

Para cada problema: medida atual, causa com `arquivo:linha`, mudança proposta e o ganho esperado ou medido.
