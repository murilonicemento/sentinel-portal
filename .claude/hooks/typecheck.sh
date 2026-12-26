#!/usr/bin/env bash
# Stop: `pnpm typecheck` (tsc -b, incremental) se algum .ts/.tsx mudou nesta sessão.
# Bloqueia só por erros nos arquivos editados nesta sessão; erros em outros arquivos
# (trabalho em andamento de outra pessoa) viram um aviso ao usuário.
set -u
source "$(dirname "$0")/_lib.sh"

mapfile -t files < <(tracked typecheck)
[ "${#files[@]}" -gt 0 ] || exit 0

if ! has_script typecheck || [ ! -d "$PROJECT_DIR/node_modules" ]; then
  clear_tracked typecheck
  exit 0
fi

if out="$(cd "$PROJECT_DIR" && pnpm run --silent typecheck 2>&1)"; then
  clear_tracked typecheck
  exit 0
fi

# Linhas do tsc: "src/x.tsx(10,5): error TS2322: ...". Um tsconfig editado responde por todos.
mine="$(printf '%s\n' "$out" | grep -E '^[^ ]+\([0-9]+,[0-9]+\): error' | while IFS= read -r line; do
  path="${line%%(*}"
  for f in "${files[@]}"; do
    if [ "$path" = "$f" ] || [[ "$f" == tsconfig*.json ]]; then printf '%s\n' "$line"; break; fi
  done
done)"

if [ -z "$mine" ]; then
  total="$(printf '%s\n' "$out" | grep -cE ': error TS[0-9]+' || true)"
  clear_tracked typecheck
  printf '{"systemMessage":"typecheck: %s erro(s) em arquivos não editados nesta sessão. Rode pnpm typecheck para ver."}\n' "${total:-?}"
  exit 0
fi

printf 'pnpm typecheck falhou nos arquivos editados:\n%s\n' "$(printf '%s' "$mine" | clip 40)" >&2
[ "$(json_get stop_hook_active)" = "true" ] && exit 1
exit 2
