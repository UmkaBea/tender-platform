#!/bin/sh
# Собирает архив для сервера: tender-platform.tgz. На сервере ни npm, ни сборка не нужны.
set -e
cd "$(dirname "$0")/.."
npm ci --include=dev
STANDALONE=1 npm run build
out=$(mktemp -d)
cp -R .next/standalone "$out/app"
rm -rf "$out/app/data"
mkdir -p "$out/app/.next"
cp -R .next/static "$out/app/.next/static"
cp deploy/docker-compose.yml "$out/"
tar -czf tender-platform.tgz -C "$out" .
rm -rf "$out"
ls -lh tender-platform.tgz
