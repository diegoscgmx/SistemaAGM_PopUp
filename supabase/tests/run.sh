#!/usr/bin/env bash
# Prueba las migraciones en un Postgres local (15+), usuario postgres.
# Uso: PGHOST=localhost PGPORT=5432 ./run.sh
#
# Cada archivo corre en una base nueva y dos veces: con y sin los permisos
# automáticos de la API de Supabase (la opción "Grant API access automatically").
#   01_escenarios.sql       solo el esquema inicial, que es lo que prueba.
#   02_... en adelante      todas las migraciones, en orden.
set -euo pipefail
cd "$(dirname "$0")"
# Sin esto, en Windows los mensajes con acentos no coinciden con lo esperado.
export PGCLIENTENCODING=UTF8

base_nueva() {
  psql -U postgres -q -c "drop database if exists agm_test" -c "create database agm_test"
  # Los roles son globales del servidor: el stub los crea una vez y los reutiliza.
  PGOPTIONS="-c agm.permisos_automaticos=$1" \
    psql -U postgres -d agm_test -q -v ON_ERROR_STOP=1 -f 00_stub_supabase.sql
}

correr() {
  psql -U postgres -d agm_test -v ON_ERROR_STOP=1 -At -f "$1" | grep -v '^$'
}

for modo in off on; do
  echo "== Permisos automáticos de la API: $modo =="
  base_nueva "$modo"
  psql -U postgres -d agm_test -q -v ON_ERROR_STOP=1 -f ../migrations/20261215000000_esquema_inicial.sql
  correr 01_escenarios.sql

  for prueba in 0[2-9]_*.sql; do
    base_nueva "$modo"
    for migracion in ../migrations/*.sql; do
      psql -U postgres -d agm_test -q -v ON_ERROR_STOP=1 -f "$migracion"
    done
    correr "$prueba"
  done
done
