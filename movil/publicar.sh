#!/usr/bin/env bash
# Publica la versión actual de Drox móvil en GitHub Pages (https://samuelrondon.github.io/drox/)
set -e
cd "$(dirname "$0")"
node build.mjs
cp dist/index.html dist/manifest.webmanifest dist/sw.js dist/icon-180.png dist/icon-192.png dist/icon-512.png publico/
cd publico && git add -A && git commit -m "${1:-Actualiza Drox movil}" && git push
