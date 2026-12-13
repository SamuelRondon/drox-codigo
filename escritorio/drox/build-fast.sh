#!/usr/bin/env bash
# Compilación incremental de desarrollo (producción) de main + biblioteca + lector.
# Para PDF/preload o una compilación completa usar: npm run build
set -e
cd "$(dirname "$0")/.."
export PATH="$(pwd)/../tools/node_modules/.bin:$PATH"
npm run patch-pdfjs >/dev/null
pids=()
for cfg in webpack.config.main.js webpack.config.renderer-library.js webpack.config.renderer-reader.js; do
  ( npx cross-env NODE_ENV=production webpack --config "$cfg" > "drox/tests/out/build-${cfg}.log" 2>&1; echo "EXIT $? $cfg" ) &
  pids+=($!)
done
for p in "${pids[@]}"; do wait "$p"; done
cp src/package.json dist/package.json
grep -h -a -E "compiled|ERROR in" drox/tests/out/build-*.log | sed 's/\x1b\[[0-9;]*m//g'
