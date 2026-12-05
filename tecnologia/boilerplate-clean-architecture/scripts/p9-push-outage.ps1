$ErrorActionPreference = 'Stop'
$env:CADDY_PORT = '8081'
$id = 'p9-push-' + (Get-Date -Format 'yyyyMMddHHmmss')
$receiver = $id + '-recipient'
$payload = '{"idPropietario":"' + $id + '-owner","nombreMascota":"P9","latitud":-13.16,"longitud":-74.22,"radioKm":5}'
$insertOwner = "INSERT INTO perfiles.propietarios(id,nombre,ubicacion,radio_km,alertas_activas) VALUES ('$receiver','P9',ST_SetSRID(ST_MakePoint(-74.22,-13.16),4326)::geography,5,TRUE)"
$insertEvent = "INSERT INTO compartido.bandeja_salida(id,tipo,datos,ocurrio_en,id_correlacion) VALUES ('$id','MascotaPerdidaReportada','$payload'::jsonb,NOW(),'$id')"
$db = 'rimaypet'

try {
  docker compose stop worker
  if ($LASTEXITCODE -ne 0) { throw 'No se pudo detener worker para configurar el fallo' }
  docker compose exec -T postgres psql -U postgres -d $db -v ON_ERROR_STOP=1 -c $insertOwner
  if ($LASTEXITCODE -ne 0) { throw 'No se pudo crear el destinatario aislado' }
  $recipients = docker compose exec -T postgres psql -U postgres -d $db -Atc "SELECT count(*) FROM perfiles.propietarios p WHERE p.alertas_activas=TRUE AND ST_DWithin(p.ubicacion,ST_SetSRID(ST_MakePoint(-74.22,-13.16),4326)::geography,LEAST(5,p.radio_km)*1000) AND p.id <> '$($id)-owner'"
  if ($LASTEXITCODE -ne 0 -or [int]$recipients.Trim() -lt 1) { throw "EQ-05 requiere al menos un destinatario elegible; consulta devolvió $recipients" }
  docker compose exec -T postgres psql -U postgres -d $db -v ON_ERROR_STOP=1 -c $insertEvent
  if ($LASTEXITCODE -ne 0) { throw 'No se pudo insertar evento de prueba' }
  $health = (Invoke-WebRequest http://localhost:8081/health/ready -TimeoutSec 5).StatusCode

  $env:PUSH_SIMULADO_FALLA = 'true'
  docker compose up -d worker
  if ($LASTEXITCODE -ne 0) { throw 'No se pudo iniciar el worker con push simulado fallido' }
  $configuredFailure = docker inspect --format '{{range .Config.Env}}{{println .}}{{end}}' boilerplate-clean-architecture-worker-1 | Select-String '^PUSH_SIMULADO_FALLA=true$'
  if (-not $configuredFailure) { throw 'El worker no recibió PUSH_SIMULADO_FALLA=true' }

  $timer = [System.Diagnostics.Stopwatch]::StartNew()
  do {
    Start-Sleep -Seconds 1
    $row = (docker compose exec -T postgres psql -U postgres -d $db -Atc "SELECT estado||'|'||intentos FROM compartido.bandeja_salida WHERE id='$id'").Trim()
  } until ($row -eq 'fallido|5' -or $timer.Elapsed.TotalSeconds -gt 60)
  $timer.Stop()
  "api_health_during_push_outage=$health"
  "eligible_recipients=$($recipients.Trim())"
  "push_failure_state=$row elapsed_seconds=$([math]::Round($timer.Elapsed.TotalSeconds,3))"

  docker compose stop worker
  $env:PUSH_SIMULADO_FALLA = 'false'
  docker compose exec -T postgres psql -U postgres -d $db -v ON_ERROR_STOP=1 -c "UPDATE compartido.bandeja_salida SET estado='pendiente',intentos=0,ultimo_error=NULL,disponible_en=NOW() WHERE id='$id'"
  docker compose up -d worker
  if ($LASTEXITCODE -ne 0) { throw 'No se pudo reiniciar worker con push recuperado' }
  $recovery = [System.Diagnostics.Stopwatch]::StartNew()
  do {
    Start-Sleep -Seconds 1
    $after = docker compose exec -T postgres psql -U postgres -d $db -Atc "SELECT estado FROM compartido.bandeja_salida WHERE id='$id'"
  } until ($after -eq 'procesado' -or $recovery.Elapsed.TotalSeconds -gt 30)
  $recovery.Stop()
  $processed = docker compose exec -T postgres psql -U postgres -d $db -Atc "SELECT count(*) FROM compartido.eventos_procesados WHERE consumidor='notificaciones' AND id_evento='$id'"
  "push_recovery_state=$after notification_processed_once=$processed elapsed_seconds=$([math]::Round($recovery.Elapsed.TotalSeconds,3)) event_id=$id"
  if ($row -ne 'fallido|5' -or $after -ne 'procesado' -or $processed -ne '1') { throw 'El ciclo de falla/reintento/recuperación no completó los estados esperados' }
} finally {
  $env:PUSH_SIMULADO_FALLA = 'false'
  docker compose up -d worker | Out-Null
  docker compose exec -T postgres psql -U postgres -d $db -c "DELETE FROM compartido.eventos_procesados WHERE id_evento='$id'; DELETE FROM compartido.bandeja_salida WHERE id='$id'; DELETE FROM perfiles.propietarios WHERE id='$receiver'" | Out-Null
}
