#!/usr/bin/env bash
# Prueba la migración en un Postgres local (15+), usuario postgres.
# Uso: PGHOST=localhost PGPORT=5432 ./run.sh
# Corre los escenarios dos veces: con y sin los permisos automáticos de Supabase.
set -euo pipefail
cd "$(dirname "$0")"
for modo in off on; do
  echo "== Permisos automáticos de la API: $modo =="
  psql -U postgres -q -c "drop database if exists agm_test" -c "create database agm_test"
  # Los roles son globales del servidor: se limpian para que cada modo empiece igual.
  PGOPTIONS="-c agm.permisos_automaticos=$modo" \
    psql -U postgres -d agm_test -q -v ON_ERROR_STOP=1 -f 00_stub_supabase.sql
  psql -U postgres -d agm_test -q -v ON_ERROR_STOP=1 -f ../migrations/20261215000000_esquema_inicial.sql
  psql -U postgres -d agm_test -v ON_ERROR_STOP=1 -At -f 01_escenarios.sql | grep -v '^$'
done
