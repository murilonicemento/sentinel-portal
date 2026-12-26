# syntax=docker/dockerfile:1
FROM node:22-alpine AS build
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
# Os valores reais vêm do config.js gerado na subida; estes só satisfazem a validação do build.
ENV VITE_OIDC_AUTHORITY=http://placeholder.invalid/realms/sentinel \
    VITE_OIDC_CLIENT_ID=sentinel-portal \
    VITE_API_BASE=/gateway/v1
RUN pnpm build

FROM nginx:1.27-alpine
ENV PORTAL_API_GATEWAY_URL=http://api-gateway:8080 \
    PORTAL_OIDC_CLIENT_ID=sentinel-portal \
    PORTAL_API_BASE=/gateway/v1
RUN rm /etc/nginx/conf.d/default.conf
COPY nginx.conf /etc/nginx/templates/default.conf.template
COPY docker/15-portal-csp-origin.envsh docker/40-portal-config.sh /docker-entrypoint.d/
COPY --from=build /app/dist /usr/share/nginx/html
# Usuário sem privilégio; config.js é reescrito na subida.
RUN chown -R nginx:nginx /usr/share/nginx/html /etc/nginx/conf.d /var/cache/nginx \
 && touch /var/run/nginx.pid && chown nginx:nginx /var/run/nginx.pid
USER nginx
EXPOSE 8080
