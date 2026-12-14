#!/bin/sh
# Inicialização do container do app: migrations -> seed -> next start.
# Qualquer etapa que falhe encerra o container (e o `npm run up` falha).
set -e

echo "[entrypoint] aplicando migrations"
npx tsx src/db/migrate.ts

echo "[entrypoint] rodando a seed"
npx tsx src/db/seed.ts

echo "[entrypoint] iniciando o app"
exec npx next start -p 3000 -H 0.0.0.0
