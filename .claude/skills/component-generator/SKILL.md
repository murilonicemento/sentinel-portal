---
name: component-generator
description: Cria um componente ou uma tela nova do portal seguindo as convenções do projeto (tipos do contrato, primitivas existentes, quatro estados de dados, filtros na URL, teste). Use quando pedirem um componente, uma tela, uma aba ou uma seção nova.
argument-hint: "[nome ou tela, ex.: AlertsPage ou /alerts]"
---

# Gerar componente ou tela

Alvo: $ARGUMENTS

1. **Especificação.** Ache no `docs/portal-plataforma.md` a tela (§10) e os endpoints (§9) envolvidos. Se o dado não existe em `contracts/`, pare e diga que é uma lacuna (§12) em vez de inventar o campo.
2. **Lugar.** Tela ou seção de uma área → `src/features/<área>/<Nome>.tsx`. Reusável e sem conhecer telas → `src/components/`. Primitiva visual sem dados → `src/components/ui/`. Siga `.claude/rules/architecture.md`.
3. **Dados.** Se falta um hook, crie-o em `src/api/<serviço>.ts` no padrão do arquivo: tipo `NonNullable<components["schemas"][…]>`, `unwrap` e `toPaged`, chave de query completa, `enabled` para parâmetros obrigatórios e `keepPreviousData` em listas.
4. **URL.** Filtros e paginação: schema em `src/routes/search.ts`, `validateSearch` em `router.tsx` e, se for tela nova, o item em `nav` do `AppShell.tsx`.
5. **Componente.** Comece pela tabela de reuso de `.claude/rules/components.md`. Cubra os quatro estados (carregando, vazio com mensagem específica, erro com `ErrorState` ou `DataTable`, sucesso) e mostre os erros de campo do 400 com `fieldErrors`. Nenhuma ação de escrita.
6. **Teste.** Crie `<Nome>.test.tsx` ao lado, com a skill `frontend-testing`: sucesso, vazio e pelo menos um erro (403 ou 500).
7. **Conferência.** Rode `pnpm typecheck`, `pnpm lint` e `pnpm test <arquivo>`. Informe o que foi criado e o que ficou de fora.
