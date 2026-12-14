#!/bin/sh
set -e
echo "[entrypoint] Aplicando migraciones..."
npx prisma migrate deploy
echo "[entrypoint] Datos base..."
node scripts/bootstrap.mjs
echo "[entrypoint] Arrancando Sebigol en el puerto ${PORT:-3000}"
exec npx next start -p "${PORT:-3000}"
