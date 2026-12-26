---
name: frontend-code-review
description: Revisa o diff atual do portal (ou um commit, branch ou caminho) atrás de bugs, quebras de arquitetura, segurança, desempenho e das invariantes do projeto, com severidade, arquivo, linha e evidência. Use quando pedirem revisão do frontend ou antes de abrir um PR.
argument-hint: "[alvo: vazio = mudanças locais; ou branch, commit ou caminho]"
allowed-tools: Read Grep Glob Bash(git diff *) Bash(git status *) Bash(git log *) Bash(git show *)
---

# Revisão de código do frontend

Alvo: $ARGUMENTS (vazio = mudanças locais).

## 1. Montar o diff

- Vazio: `git diff HEAD` mais os arquivos de `git status --porcelain`. Sem commits no repositório, todos os arquivos não rastreados são o alvo.
- Branch: `git diff main...<branch>`. Commit: `git show <sha>`. Caminho: o arquivo inteiro.
- Ignore `src/api/generated/`, `contracts/` e `pnpm-lock.yaml`, mas aponte se mudaram sem a mudança correspondente (contrato sem regerar tipos, dependência sem justificativa).

## 2. Ler com contexto

Para cada arquivo, leia as funções inteiras em volta das linhas mudadas e quem as chama (`Grep` pelo nome). Uma suspeita só vira achado com a evidência no código.

## 3. Procurar, nesta ordem

1. **Invariantes:** qualquer escrita (método diferente de GET, fora das duas buscas do geospatial); botão de ação; edição manual de arquivo gerado.
2. **Correção:** estado da URL fora do schema; `page` não volta a 1 quando um filtro muda; chave de query sem um parâmetro usado na `queryFn`; `enabled` ausente com parâmetro obrigatório; `undefined` de índice não tratado; fuso errado (instante sem `DateTime` ou `formatDateTime`); `eventId` de notificação montado à mão em vez de `lib/notifications.ts`; coordenada arredondada em vez de truncada (`riskCell`).
3. **Segurança:** pontos de `.claude/rules/security.md`.
4. **Arquitetura:** dependência no sentido errado ou chamada HTTP fora de `src/api/` (`.claude/rules/architecture.md`).
5. **Estados e acessibilidade:** carregando, vazio ou erro faltando; controle sem rótulo; status só por cor.
6. **Desempenho:** chamadas em leque sem `mapWithConcurrency`; colunas ou objetos recriados a cada render e passados para tabela ou mapa; biblioteca pesada importada fora de `lazy()`.

## 4. Relatar

Um achado por item, do mais grave para o menos grave:

`[alta|média|baixa] caminho:linha: o problema, numa frase`
`Evidência:` o trecho ou o fluxo que prova. `Correção:` a mudança mínima.

Alta = dado errado, quebra de invariante ou falha de segurança; média = bug em caso de borda ou quebra de convenção com efeito real; baixa = manutenção. Sem achados, diga isso e o que foi conferido. Não altere arquivos.
