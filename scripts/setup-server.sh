#!/bin/bash
# Setup script for Mainique Control — run once on the server
# Usage: bash scripts/setup-server.sh
set -e

DEPLOY_DIR="/opt/services/mainique-control"
NETWORK="mainique_net"
DB_NAME="mainique_db"
DB_USER="mainique_user"
DB_PASS="mainique_secret_2026"
PORT=3100

echo "=== Mainique Control — Setup ==="

# ── 1. Clone / update repo ────────────────────────────────────────────────────
if [ -d "$DEPLOY_DIR/.git" ]; then
  echo "[1/8] Actualizando repo..."
  git -C "$DEPLOY_DIR" pull
else
  echo "[1/8] Clonando repo..."
  sudo mkdir -p "$DEPLOY_DIR"
  sudo chown "$USER:$USER" "$DEPLOY_DIR"
  git clone https://github.com/gutiajuanca-art/mainique-control.git "$DEPLOY_DIR"
fi

# ── 2. Crear .env.production ──────────────────────────────────────────────────
ENV_FILE="$DEPLOY_DIR/.env.production"
if [ ! -f "$ENV_FILE" ]; then
  echo "[2/8] Generando .env.production..."
  AUTH_SECRET=$(openssl rand -base64 32)
  cat > "$ENV_FILE" <<EOF
DATABASE_URL=postgresql://${DB_USER}:${DB_PASS}@mainique_postgres:5432/${DB_NAME}
REDIS_URL=redis://mainique_redis:6379
NEXTAUTH_URL=https://grifo.rodosys.com
AUTH_SECRET=${AUTH_SECRET}
HOST=0.0.0.0
PORT=3000
EOF
  echo "   .env.production creado con AUTH_SECRET generado"
else
  echo "[2/8] .env.production ya existe, no se sobreescribe"
fi

# ── 3. Crear red Docker ───────────────────────────────────────────────────────
echo "[3/8] Red Docker..."
docker network create "$NETWORK" 2>/dev/null && echo "   Red creada" || echo "   Red ya existe"

# ── 4. PostgreSQL ─────────────────────────────────────────────────────────────
echo "[4/8] PostgreSQL..."
if ! docker ps -a --format '{{.Names}}' | grep -q "^mainique_postgres$"; then
  docker run -d \
    --name mainique_postgres \
    --restart unless-stopped \
    --network "$NETWORK" \
    -e POSTGRES_DB="$DB_NAME" \
    -e POSTGRES_USER="$DB_USER" \
    -e POSTGRES_PASSWORD="$DB_PASS" \
    -v mainique_pgdata:/var/lib/postgresql/data \
    postgres:16-alpine
  echo "   Esperando que PostgreSQL inicie..."
  sleep 5
else
  echo "   mainique_postgres ya existe"
fi

# ── 5. Redis ──────────────────────────────────────────────────────────────────
echo "[5/8] Redis..."
if ! docker ps -a --format '{{.Names}}' | grep -q "^mainique_redis$"; then
  docker run -d \
    --name mainique_redis \
    --restart unless-stopped \
    --network "$NETWORK" \
    -v mainique_redis_data:/data \
    redis:7-alpine redis-server --appendonly yes
else
  echo "   mainique_redis ya existe"
fi

# ── 6. Build imagen ───────────────────────────────────────────────────────────
echo "[6/8] Construyendo imagen (puede tardar ~10 min en la Pi)..."
docker build --force-rm -t mainique-app:latest \
  -f "$DEPLOY_DIR/Dockerfile.prod" \
  "$DEPLOY_DIR"

# ── 7. Iniciar app ────────────────────────────────────────────────────────────
echo "[7/8] Iniciando contenedor..."
docker rm -f mainique_app 2>/dev/null || true
docker run -d \
  --name mainique_app \
  --restart unless-stopped \
  --network "$NETWORK" \
  --env-file "$ENV_FILE" \
  -p 127.0.0.1:${PORT}:3000 \
  mainique-app:latest

echo "   Esperando que la app inicie (migraciones incluidas)..."
sleep 10
docker logs --tail 30 mainique_app

# ── 8. Limpiar imágenes viejas ────────────────────────────────────────────────
echo "[8/8] Limpiando imágenes..."
docker image prune -f

echo ""
echo "=== ¡Listo! App corriendo en 127.0.0.1:${PORT} ==="
echo "Ahora configura NGINX y Cloudflare (ver instrucciones)"
