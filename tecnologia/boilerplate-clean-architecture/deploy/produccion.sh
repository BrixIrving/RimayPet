#!/usr/bin/env bash
set -euo pipefail

deploy_dir="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
backend_dir="$(cd -- "$deploy_dir/.." && pwd)"
repo_dir="$(cd -- "$backend_dir/../.." && pwd)"
frontend_dist="$repo_dir/frontend/dist"
cd "$backend_dir"

: "${ORACLE_HOST_A:?Configura ORACLE_HOST_A}"
: "${ORACLE_HOST_B:?Configura ORACLE_HOST_B}"
: "${ORACLE_USER:?Configura ORACLE_USER}"
: "${ORACLE_SSH_PRIVATE_KEY:?Configura ORACLE_SSH_PRIVATE_KEY}"
: "${ORACLE_KNOWN_HOSTS:?Configura ORACLE_KNOWN_HOSTS con fingerprints verificados}"
: "${ORACLE_DOMAIN:?Configura ORACLE_DOMAIN}"
: "${ORACLE_API_B_PRIVATE_IP:?Configura ORACLE_API_B_PRIVATE_IP}"
: "${ORACLE_DB_PRIVATE_IP:?Configura ORACLE_DB_PRIVATE_IP}"
: "${IMAGE:?IMAGE debe identificar la imagen inmutable publicada}"
: "${GHCR_USERNAME:?Configura GHCR_USERNAME}"
: "${GHCR_TOKEN:?Configura GHCR_TOKEN con permiso de lectura de paquetes}"

backup_mode="${BACKUP_MODE:-oci}"
case "$backup_mode" in
  oci|local) ;;
  *) echo "BACKUP_MODE debe ser 'oci' o 'local'." >&2; exit 1 ;;
esac
if [[ ! -d "$frontend_dist" ]]; then
  echo "No existe frontend/dist; compila la PWA antes de desplegar." >&2
  exit 1
fi

ssh_dir="$(mktemp -d)"
trap 'rm -rf "$ssh_dir"' EXIT
key="$ssh_dir/deploy_key"
printf '%s\n' "$ORACLE_SSH_PRIVATE_KEY" > "$key"
chmod 600 "$key"
printf '%s\n' "$ORACLE_KNOWN_HOSTS" > "$ssh_dir/known_hosts"
chmod 600 "$ssh_dir/known_hosts"
ssh_args=(-i "$key" -o IdentitiesOnly=yes -o UserKnownHostsFile="$ssh_dir/known_hosts" -o StrictHostKeyChecking=yes)
host_a="$ORACLE_USER@$ORACLE_HOST_A"
host_b="$ORACLE_USER@$ORACLE_HOST_B"
remote_dir="/opt/rimaypet"

ssh "${ssh_args[@]}" "$host_a" "mkdir -p '$remote_dir/web'"
ssh "${ssh_args[@]}" "$host_b" "mkdir -p '$remote_dir'"
scp "${ssh_args[@]}" deploy/compose.server-a.yml deploy/Caddyfile.production "$host_a:$remote_dir/"
scp "${ssh_args[@]}" deploy/compose.server-b.yml "$host_b:$remote_dir/"
scp -r "${ssh_args[@]}" "$frontend_dist/." "$host_a:$remote_dir/web/"
cat > "$ssh_dir/deploy.env" <<EOF
IMAGE=$IMAGE
DOMAIN=$ORACLE_DOMAIN
API_B_PRIVATE_IP=$ORACLE_API_B_PRIVATE_IP
DB_PRIVATE_IP=$ORACLE_DB_PRIVATE_IP
APP_ENV_FILE=/etc/rimaypet/app.env
BACKUP_MODE=$backup_mode
EOF
chmod 600 "$ssh_dir/deploy.env"
scp "${ssh_args[@]}" "$ssh_dir/deploy.env" "$host_a:$remote_dir/.deploy.env"
scp "${ssh_args[@]}" "$ssh_dir/deploy.env" "$host_b:$remote_dir/.deploy.env"

previous_image="$(ssh "${ssh_args[@]}" "$host_a" "cat '$remote_dir/current-image' 2>/dev/null || true")"
for host in "$host_a" "$host_b"; do
  printf '%s' "$GHCR_TOKEN" | ssh "${ssh_args[@]}" "$host" "docker login ghcr.io --username '$GHCR_USERNAME' --password-stdin"
done
deploy_b() { ssh "${ssh_args[@]}" "$host_b" "cd '$remote_dir' && docker compose --env-file .deploy.env -f compose.server-b.yml pull && docker compose --env-file .deploy.env -f compose.server-b.yml up -d --wait --wait-timeout 180 postgres api-b && docker compose --env-file .deploy.env -f compose.server-b.yml up -d respaldo"; }
deploy_a() { ssh "${ssh_args[@]}" "$host_a" "cd '$remote_dir' && docker compose --env-file .deploy.env -f compose.server-a.yml pull && docker compose --env-file .deploy.env -f compose.server-a.yml up -d --wait --wait-timeout 180"; }
smoke() {
  ssh "${ssh_args[@]}" "$host_b" "cd '$remote_dir' && docker compose --env-file .deploy.env -f compose.server-b.yml exec -T api-b node -e \"fetch('http://127.0.0.1:3000/health/ready').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))\""
  ssh "${ssh_args[@]}" "$host_a" "curl -fsS --retry 12 --retry-connrefused --retry-delay 5 --max-time 15 'https://$ORACLE_DOMAIN/health/ready' >/dev/null"
}

deploy_b
deploy_a
if ! smoke; then
  if [[ -n "$previous_image" ]]; then
    sed "s#^IMAGE=.*#IMAGE=$previous_image#" "$ssh_dir/deploy.env" > "$ssh_dir/rollback.env"
    scp "${ssh_args[@]}" "$ssh_dir/rollback.env" "$host_a:$remote_dir/.deploy.env"
    scp "${ssh_args[@]}" "$ssh_dir/rollback.env" "$host_b:$remote_dir/.deploy.env"
    deploy_b || true
    deploy_a || true
    if smoke; then echo "rollback_verificado=true imagen=$previous_image" >&2
    else echo "rollback_verificado=false imagen=$previous_image" >&2; fi
  fi
  echo "despliegue_revertido=$([[ -n "$previous_image" ]] && echo true || echo false)" >&2
  exit 1
fi
ssh "${ssh_args[@]}" "$host_a" "printf '%s\\n' '$IMAGE' > '$remote_dir/current-image'"
echo "despliegue_verificado=true imagen=$IMAGE"
