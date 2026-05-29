#!/bin/bash
# Construye la imagen ARM64 en tu máquina local y la transfiere a la Pi.
# Mucho más rápido que construir en la Pi directamente.
#
# Requisitos en tu máquina:
#   docker buildx ls  (verifica que arm64 aparece)
#   Si no: docker run --privileged --rm tonistiigi/binfmt --install arm64
#
# Uso:
#   bash scripts/build-local.sh
set -e

SERVER="cafeadmin@192.168.0.10"
IMAGE="mainique-app:latest"

echo "=== [1/3] Construyendo imagen ARM64 localmente... ==="
DOCKER_BUILDKIT=1 docker buildx build \
  --platform linux/arm64 \
  --load \
  -t "$IMAGE" \
  -f Dockerfile.prod \
  .

echo "=== [2/3] Transfiriendo imagen a la Pi (comprimida)... ==="
docker save "$IMAGE" | gzip | ssh "$SERVER" "docker load"

echo "=== [3/3] Reiniciando contenedor en la Pi... ==="
ssh "$SERVER" "
  docker rm -f mainique_app 2>/dev/null || true
  docker run -d \
    --name mainique_app \
    --restart unless-stopped \
    --network mainique_net \
    --env-file /opt/services/mainique-control/.env.production \
    -p 127.0.0.1:3100:3000 \
    $IMAGE
  sleep 6
  docker logs --tail 15 mainique_app
  docker image prune -f
"

echo "=== Deploy completado ==="
