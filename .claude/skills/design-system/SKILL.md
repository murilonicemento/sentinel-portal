---
name: design-system
description: Mantém os tokens de tema (Tailwind 4 @theme em src/index.css), as primitivas de src/components/ui e a consistência visual do portal. Use para adicionar ou mudar um token, cor, variante, primitiva ou padrão visual, ou para achar estilo fora do padrão.
---

# Design system

Fonte única: `@theme` em `src/index.css` (tokens) e `src/components/ui/` (primitivas com `cva`). As regras de uso estão em `.claude/rules/styling.md`; aqui fica o procedimento.

## Mudar ou adicionar um token

1. Confira se um token existente resolve (`grep -n -- "--color-" src/index.css`).
2. Dê um nome de papel (`--color-<papel>`), não de matiz. Para série de gráfico, use o próximo `--color-series-N`; as 8 séries seguem uma paleta categórica validada para daltonismo, então não reordene nem troque uma delas sem validar de novo.
3. Confira o contraste do par texto/fundo que o token vai formar: 4,5:1 para texto e 3:1 para bordas e marcas.
4. Procure usos de cor solta que o token substitui: `grep -rnE "#[0-9a-fA-F]{3,6}|bg-(white|gray|slate)-|text-(gray|slate)-" src --include=*.tsx`.

## Adicionar uma primitiva ou variante

1. Confira se já existe em `src/components/ui/` ou como componente compartilhado (`DataTable`, `StatusBadge`, `Sheet`…).
2. Primitiva = sem dados e sem hooks de `api/`, com props nativas (`ComponentProps<"button">`), `cn()` no `className` e variantes em `cva`.
3. Se embrulhar o Radix, mantenha o comportamento de acessibilidade dele (foco, `Esc`, ARIA); não o reimplemente.
4. Um pacote novo (outra primitiva do Radix) é dependência nova: peça aprovação.

## Auditoria de consistência

Liste, com arquivo e linha: cores fora dos tokens, status pintados fora do `StatusBadge`, espaçamentos e raios fora da escala usada (`rounded-md` em controles, `rounded-lg` em cartões), estados de carregamento sem `Skeleton` e títulos de tela sem `PageHeader`. Proponha a troca mínima, sem refatorar o resto.
