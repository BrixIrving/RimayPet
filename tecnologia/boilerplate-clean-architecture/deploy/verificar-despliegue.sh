#!/usr/bin/env bash
# Verifica un despliegue desde FUERA de los servidores.
# Uso:  bash verificar-despliegue.sh https://tu-dominio
set -uo pipefail
BASE="${1:-}"; [ -n "$BASE" ] || { echo "Uso: bash verificar-despliegue.sh https://tu-dominio"; exit 2; }
BASE="${BASE%/}"
ok=0; fallo=0
paso() { # descripcion comando...
  local d="$1"; shift
  if "$@" >/dev/null 2>&1; then echo "  [ OK ] $d"; ok=$((ok+1)); else echo "  [FALLA] $d"; fallo=$((fallo+1)); fi
}
json() { sed -n "s/.*\"$1\":\"\([^\"]*\)\".*/\1/p" | head -1; }

echo "== Verificación de $BASE =="
paso "HTTPS válido y la página principal responde" curl -fsS --max-time 15 "$BASE/"
paso "/health/live responde 200" curl -fsS --max-time 10 "$BASE/health/live"
paso "/health/ready responde 200" curl -fsS --max-time 10 "$BASE/health/ready"
paso "Swagger UI disponible en /docs" curl -fsS --max-time 10 -L "$BASE/docs"
paso "/metrics NO es público (debe responder 404 o 403)" bash -c "c=\$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 '$BASE/metrics'); [ \"\$c\" = 404 ] || [ \"\$c\" = 403 ]"

CORREO="verif-$(date +%s)@ejemplo.test"; CLAVE="ClaveSegura-12345"
echo "== Flujo funcional con un usuario de prueba ($CORREO) =="
R=$(curl -sS --max-time 15 -X POST "$BASE/api/v1/auth/register" -H 'Content-Type: application/json' -d "{\"correo\":\"$CORREO\",\"contrasena\":\"$CLAVE\",\"nombre\":\"Verificación\"}")
paso "Registro de usuario" bash -c "echo '$R' | grep -q '\"id\"'"
T=$(curl -sS --max-time 15 -X POST "$BASE/api/v1/auth/login" -H 'Content-Type: application/json' -d "{\"correo\":\"$CORREO\",\"contrasena\":\"$CLAVE\"}")
TOKEN=$(printf '%s' "$T" | json accessToken)
paso "Inicio de sesión devuelve token" test -n "$TOKEN"
AUTH="Authorization: Bearer $TOKEN"
paso "Ruta protegida sin token responde 401" bash -c "[ \"\$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 '$BASE/api/v1/pets')\" = 401 ]"
paso "Ubicación y radio guardados" curl -fsS --max-time 15 -X PUT "$BASE/api/v1/owners/me/location" -H "$AUTH" -H 'Content-Type: application/json' -d '{"latitud":-13.1588,"longitud":-74.2232,"radioKm":3}'
M=$(curl -sS --max-time 15 -X POST "$BASE/api/v1/pets" -H "$AUTH" -H 'Content-Type: application/json' -d '{"nombre":"Prueba","especie":"perro"}')
PET=$(printf '%s' "$M" | json id)
paso "Mascota creada" test -n "$PET"
A=$(curl -sS --max-time 15 -X POST "$BASE/api/v1/alerts" -H "$AUTH" -H 'Content-Type: application/json' -H "Idempotency-Key: $(cat /proc/sys/kernel/random/uuid 2>/dev/null || date +%s%N)" -d "{\"idMascota\":\"$PET\",\"descripcion\":\"Verificación\",\"latitud\":-13.1588,\"longitud\":-74.2232,\"radioKm\":3}")
ALERTA=$(printf '%s' "$A" | json id)
paso "Alerta reportada (201)" test -n "$ALERTA"
paso "Estado público sin sesión" bash -c "curl -fsS --max-time 10 '$BASE/api/v1/alerts/$ALERTA/status' | grep -q perdida"

echo "== Reparto entre réplicas (15 solicitudes) =="
for i in $(seq 1 15); do curl -s -o /dev/null -D - --max-time 10 "$BASE/health/ready" | tr -d '\r' | grep -i '^x-replica-id' ; done | sort | uniq -c || true
echo "(Si no aparece ninguna línea, la cabecera X-Replica-Id aún no está implementada: tarea T-INT-03.)"

echo
echo "Resultado: $ok pasos correctos, $fallo con falla."
[ "$fallo" -eq 0 ]
