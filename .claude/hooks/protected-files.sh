#!/usr/bin/env bash
# PreToolUse (Edit|Write): recusa edições em segredos, lockfiles e arquivos gerados.
# Exit 2 recusa a ferramenta e mostra o stderr ao Claude.
set -u
source "$(dirname "$0")/_lib.sh"

file="$(json_get tool_input.file_path)"
[ -n "$file" ] || exit 0
rel="$(rel_path "$file")"
[ -n "$rel" ] || exit 0 # fora do projeto: não é com este hook

deny() {
  printf 'Edição bloqueada em %s: %s\n' "$rel" "$1" >&2
  exit 2
}

case "$rel" in
  .env.example) ;;
  .env | .env.* | */.env | */.env.*)
    deny "arquivo de ambiente local. Só .env.example é versionado; peça ao usuário para mudar o .env." ;;
  *.pem | *.key | *.p12 | *.pfx | */id_rsa* | id_rsa*)
    deny "chave ou certificado. Não edite segredos." ;;
  pnpm-lock.yaml | package-lock.json | yarn.lock | */pnpm-lock.yaml)
    deny "lockfile. Dependências mudam só com 'pnpm add' ou 'pnpm remove', com aprovação do usuário." ;;
  src/api/generated/*)
    deny "tipos gerados de contracts/. Rode 'pnpm api:types'." ;;
  contracts/*)
    deny "cópia de docs/openapi do repositório sentinel. Atualize com 'pnpm contracts:sync'." ;;
  .git/* | node_modules/* | dist/*)
    deny "diretório gerenciado por ferramentas." ;;
esac
exit 0
