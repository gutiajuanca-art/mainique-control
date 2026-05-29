#!/bin/bash
# Redeploy rápido (pull + rebuild + restart) — para actualizaciones
set -e

DEPLOY_DIR="/opt/services/mainique-control"

echo "=== Mainique Control — Redeploy ==="

git -C "$DEPLOY_DIR" pull

# BuildKit activo para usar cache mounts del Dockerfile
DOCKER_BUILDKIT=1 docker build -t mainique-app:latest \
  -f "$DEPLOY_DIR/Dockerfile.prod" \
  "$DEPLOY_DIR"

docker rm -f mainique_app
docker run -d \
  --name mainique_app \
  --restart unless-stopped \
  --network mainique_net \
  --env-file "$DEPLOY_DIR/.env.production" \
  -p 127.0.0.1:3100:3000 \
  mainique-app:latest

sleep 8
docker logs --tail 20 mainique_app
docker image prune -f

echo "=== Redeploy completado ==="
