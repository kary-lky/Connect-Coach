#!/bin/sh
set -e

if [ -n "$DATABASE_URL" ]; then
  echo "[boot] Applying database migrations..."
  prisma migrate deploy
  echo "[boot] Running seed..."
  node /app/prisma/seed.js
fi

echo "[boot] Starting Connect Coach server..."
exec node server.js
