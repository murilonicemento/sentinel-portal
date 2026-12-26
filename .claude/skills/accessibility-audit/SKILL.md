---
name: accessibility-audit
description: Audita uma tela ou componente do portal quanto a WCAG 2.2 AA — HTML semântico, teclado, foco, ARIA, rótulos de formulário, contraste e status só por cor — com arquivo, linha e critério WCAG. Use quando pedirem auditoria de acessibilidade ou antes de entregar uma tela.
argument-hint: "[tela, rota ou arquivo]"
---

# Auditoria de acessibilidade

Alvo: $ARGUMENTS. As restrições do projeto estão em `.claude/rules/accessibility.md`; esta skill é o procedimento de verificação.

## 1. Inventário

Leia o componente da tela e cada componente que ele renderiza, até as primitivas de `src/components/ui/`. Liste os controles interativos, as tabelas, os diálogos, os gráficos e os mapas.

## 2. Conferências no código

| Ponto              | Como conferir                                                                                  | WCAG          |
| ------------------ | ---------------------------------------------------------------------------------------------- | ------------- |
| Rótulos            | cada `Input`/`Select` tem `id` e um `Field htmlFor` igual                                      | 1.3.1, 3.3.2  |
| Nome acessível     | botões só com ícone têm `aria-label`; links têm texto                                          | 4.1.2         |
| Teclado            | `onClick` só em `button`/`a`; linha clicável tem link equivalente; nada de `tabIndex` positivo | 2.1.1, 2.4.3  |
| Foco               | painéis pelo `Sheet` (Radix); o foco não some em elemento escondido                            | 2.4.7, 2.4.11 |
| Cor                | status, cota e séries de gráfico também têm texto ou rótulo                                    | 1.4.1         |
| Contraste          | calcule o par de tokens usado em `src/index.css` (texto 4,5:1, marcas e bordas 3:1)            | 1.4.3, 1.4.11 |
| Mudanças dinâmicas | erro com `role="alert"`, carregamento com `aria-busy` ou `role="status"`                       | 4.1.3         |
| Tabelas            | `caption`, `th scope="col"`                                                                    | 1.3.1         |
| Gráficos e mapas   | `role="img"` com `aria-label` descritivo e o dado também em texto ou tabela                    | 1.1.1         |
| Idioma             | `lang="pt-BR"` em `index.html`                                                                 | 3.1.1         |

## 3. Verificação no navegador (só se houver ferramenta de navegador)

Navegue só com `Tab`, `Shift+Tab`, `Enter`, `Esc` e setas: ordem do foco, anel visível, painel que prende e devolve o foco. Se não houver ferramenta de navegador, diga que essa parte não foi verificada; não a dê como aprovada.

## 4. Relatório

`[bloqueante|grave|menor] caminho:linha (WCAG x.y.z): problema. Correção: …`. Bloqueante = impede o uso por teclado ou leitor de tela. Termine com o que foi verificado só no código e o que foi verificado renderizado.
