#!/usr/bin/env python3
"""Deploy via paramiko: transfiere imagen ARM64 ya compilada y reinicia solo mainique_app."""
import subprocess
import sys
import paramiko

SERVER = "192.168.0.10"
USER   = "cafeadmin"
PASS   = "100511Jc@c"
IMAGE  = "mainique-app:latest"
APP    = "mainique_app"
NET    = "mainique_net"
ENV    = "/opt/services/mainique-control/.env.production"
PORT   = "127.0.0.1:3100:3000"

def run_ssh(client, cmd, check=True):
    print(f"  $ {cmd}")
    _, stdout, stderr = client.exec_command(cmd)
    out = stdout.read().decode()
    err = stderr.read().decode()
    code = stdout.channel.recv_exit_status()
    if out.strip():
        print(out.strip())
    if err.strip():
        print(err.strip(), file=sys.stderr)
    if check and code != 0:
        raise RuntimeError(f"Comando falló (exit {code}): {cmd}")
    return code

client = paramiko.SSHClient()
client.set_missing_host_key_policy(paramiko.AutoAddPolicy())
print(f"Conectando a {SERVER}...")
client.connect(SERVER, username=USER, password=PASS, timeout=15)
print("Conectado.\n")

# --- Transferir imagen ---
print("=== [2/3] Transfiriendo imagen a la Pi (comprimida)... ===")
transport = client.get_transport()
channel = transport.open_session()
channel.exec_command("docker load")

proc = subprocess.Popen(
    "docker save mainique-app:latest | gzip",
    shell=True, stdout=subprocess.PIPE
)
total = 0
while True:
    chunk = proc.stdout.read(256 * 1024)  # 256 KB por chunk — suave para la Pi
    if not chunk:
        break
    channel.sendall(chunk)
    total += len(chunk)
    print(f"  Enviado: {total / 1024 / 1024:.1f} MB", end="\r")

proc.wait()
channel.shutdown_write()
load_exit = channel.recv_exit_status()
load_out = channel.makefile("rb").read().decode()
if load_out.strip():
    print(f"\n  {load_out.strip()}")
if load_exit != 0:
    raise RuntimeError(f"docker load falló (exit {load_exit})")
print("\nImagen cargada en la Pi.")

# --- Reiniciar solo mainique_app ---
print("\n=== [3/3] Reiniciando contenedor mainique_app... ===")
run_ssh(client, f"docker rm -f {APP} 2>/dev/null || true", check=False)
run_ssh(client,
    f"docker run -d "
    f"--name {APP} "
    f"--restart unless-stopped "
    f"--network {NET} "
    f"--env-file {ENV} "
    f"-p {PORT} "
    f"{IMAGE}"
)

import time
print("Esperando arranque (8s)...")
time.sleep(8)
run_ssh(client, f"docker logs --tail 20 {APP}", check=False)

# Limpiar capas huérfanas (sin forzar, solo lo no usado)
run_ssh(client, "docker image prune -f", check=False)

client.close()
print("\n=== Deploy completado ===")
