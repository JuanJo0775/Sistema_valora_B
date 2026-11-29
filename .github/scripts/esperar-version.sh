#!/usr/bin/env bash
# Espera a que Render sirva el commit de esta ejecución (#23). Lo usan deploy.yml y staging.yml.
# Necesita API_URL (sin barra final) y GITHUB_SHA.
# El health responde también con la versión ANTERIOR mientras Render construye la imagen nueva, por eso
# se compara el commit que informa /v1/health.
set -euo pipefail
: "${API_URL:?Falta la variable API_URL del entorno de GitHub}"
: "${GITHUB_SHA:?Falta GITHUB_SHA}"

echo "Esperando a que la API responda."
respondio=''
for intento in $(seq 1 30); do
  if curl --fail --silent --max-time 20 "$API_URL/v1/health" > /dev/null; then
    echo "La API responde (intento $intento)."
    respondio=si
    break
  fi
  sleep 20
done
if [ -z "$respondio" ]; then
  echo "La API no respondió en 10 minutos." >&2
  exit 1
fi

esperado="${GITHUB_SHA::7}"
for intento in $(seq 1 40); do
  actual=$(curl --silent --max-time 20 "$API_URL/v1/health" | sed -n 's/.*"commit":"\([0-9a-f]*\)".*/\1/p' || true)
  if [ "$actual" = "$esperado" ]; then
    echo "Render sirve la versión $actual (intento $intento)."
    exit 0
  fi
  echo "Intento $intento: Render sirve ${actual:-una versión que no informa su commit}, se espera $esperado."
  sleep 20
done
echo "Render no sirvió la versión $esperado en unos 14 minutos. Revisa el despliegue en Render y que RENDER_GIT_COMMIT exista." >&2
exit 1
