#!/usr/bin/env bash
# Testa esquema.sql num PostgreSQL local (porta 5499, socket /tmp). Cria e apaga o banco "aprisco_teste".
set -euo pipefail
cd "$(dirname "$0")"
P="psql -h /tmp -p 5499 -U postgres -v ON_ERROR_STOP=1 -q"
$P -c "drop database if exists aprisco_teste" -c "create database aprisco_teste"
$P -d aprisco_teste -f simula-supabase.sql
$P -d aprisco_teste -f ../esquema.sql
$P -d aprisco_teste -f ../esquema.sql   # de novo: tem de ser idempotente
$P -d aprisco_teste -f regras.sql 2>&1 | sed 's/^psql:[^ ]* NOTICE:  //'
echo "Todas as regras de acesso passaram."
