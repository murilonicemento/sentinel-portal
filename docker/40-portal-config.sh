#!/bin/sh
# Gera /config.js com a configuração do ambiente, para a mesma imagem servir vários ambientes.
# Nada aqui é segredo: tudo vai para o navegador.
set -eu

: "${PORTAL_OIDC_AUTHORITY:?defina PORTAL_OIDC_AUTHORITY (ex.: https://sso.example.com/realms/sentinel)}"
: "${PORTAL_OIDC_CLIENT_ID:=sentinel-portal}"
: "${PORTAL_API_BASE:=/gateway/v1}"
: "${PORTAL_GRAFANA_URL:=}"

json_escape() { printf '%s' "$1" | sed -e 's/\\/\\\\/g' -e 's/"/\\"/g'; }

cat > /usr/share/nginx/html/config.js <<JS
window.__SENTINEL_CONFIG__ = {
  VITE_OIDC_AUTHORITY: "$(json_escape "$PORTAL_OIDC_AUTHORITY")",
  VITE_OIDC_CLIENT_ID: "$(json_escape "$PORTAL_OIDC_CLIENT_ID")",
  VITE_API_BASE: "$(json_escape "$PORTAL_API_BASE")",
  VITE_GRAFANA_URL: "$(json_escape "$PORTAL_GRAFANA_URL")"
};
JS
