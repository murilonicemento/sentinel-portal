#!/usr/bin/env bash
# Stop: ESLint só nos arquivos editados nesta sessão, uma vez por turno.
# Com erro, exit 2 faz o Claude continuar e corrigir; na segunda parada seguida
# (stop_hook_active) só avisa, para não entrar em laço.
set -u
source "$(dirname "$0")/_lib.sh"

mapfile -t files < <(tracked lint)
[ "${#files[@]}" -gt 0 ] || exit 0

eslint="$PROJECT_DIR/node_modules/.bin/eslint"
if [ ! -x "$eslint" ] || ! ls "$PROJECT_DIR"/eslint.config.* >/dev/null 2>&1; then
  clear_tracked lint
  exit 0
fi

if out="$(cd "$PROJECT_DIR" && "$eslint" --no-warn-ignored -- "${files[@]}" 2>&1)"; then
  clear_tracked lint
  exit 0
fi

printf 'ESLint encontrou problemas nos arquivos editados:\n%s\n' "$(printf '%s' "$out" | clip 60)" >&2
[ "$(json_get stop_hook_active)" = "true" ] && exit 1
exit 2
