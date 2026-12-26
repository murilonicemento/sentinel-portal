---
paths:
  - "src/**/*.tsx"
  - "src/**/*.css"
---

# Estilo

- Tailwind 4, sem `tailwind.config`: os tokens ficam em `@theme` de `src/index.css`. Use as classes dos tokens (`bg-surface`, `bg-muted`, `text-muted-foreground`, `border`, `bg-primary`, `text-primary-foreground`), não cores soltas (`bg-white`, `text-gray-500`, hex).
- Cor nova é um token novo em `@theme`, com nome de papel (`--color-sidebar`), não de matiz.
- Junte classes com `cn()` de `@/lib/cn`. Variantes de primitivas usam `cva` em `components/ui/`.
- Cores de status saem só do `StatusBadge` (tons success, warning, serious, danger, info, neutral). Não pinte status à mão.
- Séries de gráfico usam `var(--color-series-N)` na ordem fixa, a partir da 1. A cor segue a entidade, não a posição: um filtro não repinta as séries que sobram.
- Sem arquivos CSS novos. `style={{}}` só para medidas calculadas em tempo de execução (largura de barra, altura de gráfico) e para o que o MapLibre ou o Recharts exigem; nunca com cor fixa em hex (use `var(--color-…)`).
- Layout responsivo a partir de `md:` (a barra lateral vira menu abaixo disso). Tabelas largas rolam na horizontal dentro do próprio contêiner.
