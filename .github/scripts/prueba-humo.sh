#!/usr/bin/env bash
# Prueba de humo de solo lectura (#23): solo GET, sin cuenta y sin escribir nada. Lo usan deploy.yml y
# staging.yml. Uso: prueba-humo.sh <dirección base> [<otra dirección base> ...]
set -uo pipefail

if [ "$#" -eq 0 ]; then
  echo "Uso: prueba-humo.sh <dirección base> [...]" >&2
  exit 2
fi

fallos=0
comprobar() {
  # $1 = dirección base, $2 = ruta, $3 = estado esperado, $4 = texto que debe traer (opcional)
  cuerpo=$(mktemp)
  estado=$(curl --silent --max-time 30 --output "$cuerpo" --write-out '%{http_code}' "$1$2" || true)
  if [ "$estado" != "$3" ]; then
    echo "FALLA $1$2: estado $estado, se esperaba $3" >&2
    fallos=$((fallos + 1))
  elif [ -n "${4:-}" ] && ! grep -q "$4" "$cuerpo"; then
    echo "FALLA $1$2: la respuesta no trae $4" >&2
    fallos=$((fallos + 1))
  else
    echo "OK $1$2 ($estado)"
  fi
  rm -f "$cuerpo"
}

for base in "$@"; do
  if [ -z "$base" ]; then
    echo "FALLA: una dirección base llega vacía." >&2
    fallos=$((fallos + 1))
    continue
  fi
  comprobar "$base" /v1/health 200 '"status":"ok"'
  comprobar "$base" /v1/categories 200 '"items"'
  comprobar "$base" '/v1/establishments/nearby?lat=4.5339&lng=-75.6811' 200 '"items"'
  comprobar "$base" /v1/auth/session 401 '"code"'
done

if [ "$fallos" -ne 0 ]; then
  echo "La prueba de humo encontró $fallos fallas." >&2
  exit 1
fi
echo "Prueba de humo correcta."
