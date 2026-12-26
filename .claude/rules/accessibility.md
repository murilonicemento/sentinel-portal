---
paths:
  - "src/**/*.tsx"
---

# Acessibilidade (WCAG 2.2 AA)

- Todo controle de formulário tem rótulo: `Field` com `htmlFor` igual ao `id` do controle.
- Selects são `<select>` nativos (`ui/input`). Não troque por um select customizado.
- Botão só com ícone tem `aria-label`. Ícones decorativos têm `aria-hidden`.
- Cor nunca é a única indicação: status com texto (`StatusBadge`), barras de cota com o percentual escrito, gráficos com legenda ou rótulos e uma alternativa em tabela ou texto.
- Linha clicável de tabela também precisa de um link ou botão focável com a mesma ação (padrão: link no primeiro campo).
- Erros de carregamento usam `role="alert"` (`ErrorState`); progresso, `role="status"` ou `aria-busy`.
- Diálogos e painéis usam Radix (`Sheet`): foco preso, `Esc` fecha e o foco volta ao gatilho.
- Contraste mínimo de 4,5:1 para texto e 3:1 para bordas de controles e marcas de gráfico. `text-muted-foreground` sobre `bg-surface` passa; não clareie mais.
- Tabelas têm `caption` (pode ser `sr-only`) e `th scope="col"`.
