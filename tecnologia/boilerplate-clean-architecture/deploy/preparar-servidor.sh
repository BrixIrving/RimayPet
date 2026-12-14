#!/usr/bin/env bash
# Prepara un servidor Ubuntu (aarch64 o x86_64) de Oracle Cloud para RimayPet:
# instala Docker y Compose, crea las carpetas y abre los puertos en iptables.
# Ejecutar como usuario normal (ubuntu), no como root:  bash preparar-servidor.sh
set -euo pipefail
export DEBIAN_FRONTEND=noninteractive

if [ "$(id -u)" -eq 0 ]; then echo "Ejecútalo como usuario normal (ubuntu), no como root."; exit 1; fi

echo "== RimayPet: preparación del servidor =="
ARCH="$(dpkg --print-architecture)"; echo "Arquitectura: $ARCH"

sudo apt-get update -y
sudo apt-get install -y ca-certificates curl gnupg iptables-persistent netfilter-persistent

# Docker Engine y Compose desde el repositorio oficial
sudo install -m 0755 -d /etc/apt/keyrings
curl -fsSL https://download.docker.com/linux/ubuntu/gpg | sudo gpg --dearmor --yes -o /etc/apt/keyrings/docker.gpg
sudo chmod a+r /etc/apt/keyrings/docker.gpg
echo "deb [arch=${ARCH} signed-by=/etc/apt/keyrings/docker.gpg] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "$VERSION_CODENAME") stable" \
  | sudo tee /etc/apt/sources.list.d/docker.list >/dev/null
sudo apt-get update -y
sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
sudo usermod -aG docker "$USER"
sudo systemctl enable --now docker

# Carpetas de trabajo
sudo mkdir -p /opt/rimaypet /etc/rimaypet
sudo chown "$USER":"$USER" /opt/rimaypet
sudo chmod 755 /etc/rimaypet

# iptables: las imágenes de Oracle bloquean todo salvo SSH aunque la lista de seguridad permita el tráfico.
# 80 y 443 abiertos; 3000 y 5432 solo desde la subred privada (ajusta SUBRED_PRIVADA si es distinta).
SUBRED="${SUBRED_PRIVADA:-10.0.0.0/16}"
abrir() {  # protocolo puerto [origen]
  local proto="$1" puerto="$2" origen="${3:-}"
  local regla=(-p "$proto" --dport "$puerto" -j ACCEPT)
  if [ -n "$origen" ]; then regla=(-s "$origen" "${regla[@]}"); fi
  if ! sudo iptables -C INPUT "${regla[@]}" 2>/dev/null; then
    local n
    n="$(sudo iptables -L INPUT --line-numbers -n | awk '/REJECT/ {print $1; exit}')"
    if [ -n "$n" ]; then sudo iptables -I INPUT "$n" "${regla[@]}"; else sudo iptables -A INPUT "${regla[@]}"; fi
  fi
}
abrir tcp 80
abrir tcp 443
abrir udp 443
abrir tcp 3000 "$SUBRED"
abrir tcp 5432 "$SUBRED"
sudo netfilter-persistent save

echo
echo "Listo. Cierra la sesión y vuelve a entrar para aplicar el grupo docker."
echo "Comprueba con:  docker version  y  docker compose version"
echo "Reglas de entrada actuales:"; sudo iptables -L INPUT -n --line-numbers | head -20
