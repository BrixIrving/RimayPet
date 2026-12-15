#!/usr/bin/env bash
# Genera los secretos de producción y los archivos app.env.a y app.env.b.
# Requiere openssl y bash (Git Bash o WSL en Windows). Node.js es opcional (claves VAPID).
# Uso:  bash generar-secretos.sh
set -euo pipefail
cd "$(dirname "$0")"
SALIDA="salida-secretos"
mkdir -p "$SALIDA"
chmod 700 "$SALIDA" 2>/dev/null || true

# Nunca versionar los secretos
RAIZ="$(git rev-parse --show-toplevel 2>/dev/null || true)"
if [ -n "$RAIZ" ]; then
  REL="$(realpath --relative-to="$RAIZ" "$PWD/$SALIDA" 2>/dev/null || echo "tecnologia/boilerplate-clean-architecture/deploy/$SALIDA")"
  grep -qxF "$REL/" "$RAIZ/.gitignore" 2>/dev/null || echo "$REL/" >> "$RAIZ/.gitignore"
fi

command -v openssl >/dev/null || { echo "Falta openssl"; exit 1; }

# JWT RS256: claves en una sola línea con \n literales (la aplicación las normaliza)
openssl genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:2048 -out "$SALIDA/jwt-privada.pem" 2>/dev/null
openssl pkey -in "$SALIDA/jwt-privada.pem" -pubout -out "$SALIDA/jwt-publica.pem"
una_linea() { awk 'NF {sub(/\r/,""); printf "%s\\n",$0}' "$1"; }
JWT_PRIVADA="$(una_linea "$SALIDA/jwt-privada.pem")"
JWT_PUBLICA="$(una_linea "$SALIDA/jwt-publica.pem")"

PG_PASS="$(openssl rand -hex 24)"
MEDIA_SECRET="$(openssl rand -hex 32)"

# VAPID (opcional). Si falla, se deja PUSH_SIMULADO=true.
VAPID_PUB=""; VAPID_PRIV=""
if command -v node >/dev/null && command -v npx >/dev/null; then
  if J="$(npx --yes web-push generate-vapid-keys --json 2>/dev/null)"; then
    VAPID_PUB="$(printf '%s' "$J" | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>console.log(JSON.parse(s).publicKey))')"
    VAPID_PRIV="$(printf '%s' "$J" | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>console.log(JSON.parse(s).privateKey))')"
  fi
fi

comun() {
cat <<ENV
NODE_ENV=production
JWT_PRIVATE_KEY=$JWT_PRIVADA
JWT_PUBLIC_KEY=$JWT_PUBLICA
VAPID_PUBLIC_KEY=$VAPID_PUB
VAPID_PRIVATE_KEY=$VAPID_PRIV
VAPID_SUBJECT=mailto:admin@rimaypet.local
PUSH_SIMULADO=true
PUSH_SIMULADO_FALLA=false
WORKER_INTERVAL_MS=1000
MEDIA_ADAPTER=local
MEDIA_LOCAL_SECRET=$MEDIA_SECRET
MEDIA_PUBLIC_BASE_URL=https://<TU_DOMINIO>
ENV
}

{ comun
  echo "DATABASE_URL=postgres://postgres:${PG_PASS}@<IP_PRIVADA_B>:5432/rimaypet"
} > "$SALIDA/app.env.a"

{ comun
  echo "POSTGRES_PASSWORD=${PG_PASS}"
  echo "DATABASE_URL=postgres://postgres:${PG_PASS}@postgres:5432/rimaypet"
  echo "# BACKUP_MODE se define en .deploy.env de Compose (oci por defecto; valores: oci o local)."
  echo "# En modo oci, completa las variables OCI_* del archivo OPERACION-PRODUCCION.md."
} > "$SALIDA/app.env.b"

chmod 600 "$SALIDA"/app.env.a "$SALIDA"/app.env.b "$SALIDA"/*.pem 2>/dev/null || true
echo "Listo. Archivos en $SALIDA/:"
ls -1 "$SALIDA"
echo
echo "Antes de copiarlos a los servidores, edítalos y reemplaza <IP_PRIVADA_B> y <TU_DOMINIO>."
echo "NO subas esta carpeta al repositorio."
[ -n "$VAPID_PUB" ] || echo "Aviso: no se generaron claves VAPID; se usa PUSH_SIMULADO=true (las notificaciones quedan simuladas)."
