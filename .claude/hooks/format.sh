#!/usr/bin/env bash
# PostToolUse (Edit|Write): Prettier só no arquivo editado e registro do arquivo para o
# lint e o typecheck do fim do turno (lint.sh, typecheck.sh).
set -u
source "$(dirname "$0")/_lib.sh"

file="$(json_get tool_input.file_path)"
[ -n "$file" ] && [ -f "$file" ] || exit 0
rel="$(rel_path "$file")"
[ -n "$rel" ] || exit 0

case "$rel" in
  *.ts | *.tsx) track lint "$rel"; track typecheck "$rel" ;;
  *.js | *.jsx | *.mjs | *.cjs) track lint "$rel" ;;
  tsconfig*.json) track typecheck "$rel" ;;
esac

case "$rel" in
  *.ts | *.tsx | *.js | *.jsx | *.mjs | *.cjs | *.json | *.css | *.html | *.md | *.yaml | *.yml) ;;
  *) exit 0 ;;
esac

prettier="$PROJECT_DIR/node_modules/.bin/prettier"
[ -x "$prettier" ] || exit 0 # dependências não instaladas: não formata

# --ignore-unknown e o .prettierignore (generated, contracts, lockfile) decidem o resto.
if ! out="$(cd "$PROJECT_DIR" && "$prettier" --write --log-level warn --ignore-unknown -- "$rel" 2>&1)"; then
  printf 'Prettier não formatou %s (provável erro de sintaxe):\n%s\n' "$rel" "$(printf '%s' "$out" | clip 20)" >&2
  exit 2
fi
exit 0
