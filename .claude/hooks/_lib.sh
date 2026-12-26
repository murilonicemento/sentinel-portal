# Funções comuns aos hooks. Carregado com `source`; não é um hook.
# Os hooks recebem o evento em JSON no stdin (https://code.claude.com/docs/en/hooks).

PROJECT_DIR="${CLAUDE_PROJECT_DIR:-$(pwd)}"
HOOK_INPUT="$(cat)"

# json_get <caminho.com.pontos>: lê um campo do evento (vazio se ausente).
json_get() {
  HOOK_INPUT="$HOOK_INPUT" node -e '
    let v = JSON.parse(process.env.HOOK_INPUT || "{}");
    for (const k of process.argv[1].split(".")) v = v == null ? undefined : v[k];
    if (v !== undefined && v !== null) process.stdout.write(String(v));
  ' "$1" 2>/dev/null
}

# rel_path <absoluto>: caminho relativo ao projeto, ou vazio se estiver fora dele.
rel_path() {
  case "$1" in
    "$PROJECT_DIR"/*) printf '%s' "${1#"$PROJECT_DIR"/}" ;;
    *) printf '' ;;
  esac
}

# Diretório por sessão com as listas de arquivos editados (lint.list, typecheck.list).
session_cache() {
  local id
  id="$(json_get session_id | tr -cd 'A-Za-z0-9_-')"
  printf '%s/.claude/.cache/%s' "$PROJECT_DIR" "${id:-default}"
}

# track <lista> <caminho relativo>: registra o arquivo para a checagem do fim do turno.
track() {
  local dir
  dir="$(session_cache)"
  mkdir -p "$dir" && printf '%s\n' "$2" >>"$dir/$1.list"
}

# tracked <lista>: arquivos registrados que ainda existem, sem repetição.
tracked() {
  local list
  list="$(session_cache)/$1.list"
  [ -f "$list" ] || return 0
  sort -u "$list" | while IFS= read -r f; do [ -f "$PROJECT_DIR/$f" ] && printf '%s\n' "$f"; done
}

clear_tracked() { rm -f "$(session_cache)/$1.list"; }

has_script() {
  node -e 'process.exit(require(process.argv[1]).scripts?.[process.argv[2]] ? 0 : 1)' \
    "$PROJECT_DIR/package.json" "$1" 2>/dev/null
}

# Corta a saída para não encher o contexto.
clip() { head -n "${1:-40}"; }
