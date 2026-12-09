#!/bin/sh
set -eu

API_URL="${REACT_APP_API_BASE_URL:-/backend}"
cat <<JS > /usr/share/nginx/html/env-config.js
window.__ENV__ = {
  REACT_APP_API_BASE_URL: "${API_URL}"
};
JS

if [ -n "${BACKEND_UPSTREAM:-}" ]; then
  PROXY_BLOCK="
    location /backend {
        proxy_pass ${BACKEND_UPSTREAM};
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
    }"
else
  PROXY_BLOCK=""
fi

cat <<NGINX > /etc/nginx/conf.d/default.conf
server {
    listen 3000;
    server_name _;

    root /usr/share/nginx/html;
    index index.html;
${PROXY_BLOCK}

    location / {
        try_files \$uri \$uri/ /index.html;
    }
}
NGINX
