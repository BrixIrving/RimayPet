$ErrorActionPreference = 'Stop'
$env:CADDY_PORT = '8081'
$id = 'p9-eq05-' + (Get-Date -Format 'yyyyMMddHHmmss')
$payload = '{"idUsuario":"' + $id + '","nombre":"Evento P9","correo":"p9@example.test"}'
$db = 'rimaypet'

try {
  docker compose up -d api-a worker
  if ($LASTEXITCODE -ne 0) { throw 'No se pudieron iniciar api-a/worker' }
  $ready = $false
  $readyTimer = [System.Diagnostics.Stopwatch]::StartNew()
  do {
    Start-Sleep -Milliseconds 500
    try { $ready = (Invoke-WebRequest http://localhost:8081/health/ready -TimeoutSec 3).StatusCode -eq 200 } catch { }
  } until ($ready -or $readyTimer.Elapsed.TotalSeconds -gt 60)
  if (-not $ready) { throw 'La API no quedó lista antes de la prueba' }

  docker compose stop worker
  if ($LASTEXITCODE -ne 0) { throw 'No se pudo detener worker' }
  $healthDuring = (Invoke-WebRequest http://localhost:8081/health/ready -TimeoutSec 5).StatusCode
  $sql = "INSERT INTO compartido.bandeja_salida(id,tipo,datos,ocurrio_en,id_correlacion) VALUES ('$id','UsuarioRegistrado','$payload'::jsonb,NOW(),'$id')"
  docker compose exec -T postgres psql -U postgres -d $db -v ON_ERROR_STOP=1 -c $sql
  if ($LASTEXITCODE -ne 0) { throw 'No se pudo insertar el evento de prueba' }
  $before = docker compose exec -T postgres psql -U postgres -d $db -Atc "SELECT estado FROM compartido.bandeja_salida WHERE id='$id'"

  $timer = [System.Diagnostics.Stopwatch]::StartNew()
  docker compose up -d worker
  if ($LASTEXITCODE -ne 0) { throw 'No se pudo reiniciar worker' }
  do {
    Start-Sleep -Seconds 1
    $after = docker compose exec -T postgres psql -U postgres -d $db -Atc "SELECT estado FROM compartido.bandeja_salida WHERE id='$id'"
  } until ($after -eq 'procesado' -or $timer.Elapsed.TotalSeconds -gt 30)
  $timer.Stop()
  $owners = docker compose exec -T postgres psql -U postgres -d $db -Atc "SELECT count(*) FROM perfiles.propietarios WHERE id='$id'"
  $processed = docker compose exec -T postgres psql -U postgres -d $db -Atc "SELECT count(*) FROM compartido.eventos_procesados WHERE consumidor='perfiles' AND id_evento='$id'"
  "api_health_during_worker_outage=$healthDuring"
  "estado_antes_reinicio=$before"
  "estado_despues_reinicio=$after propietarios_creados=$owners evento_procesado_unico=$processed seconds=$([math]::Round($timer.Elapsed.TotalSeconds,3)) event_id=$id"
  if ($after -ne 'procesado' -or $owners -ne '1' -or $processed -ne '1') { throw 'No hubo recuperación única del evento' }
} finally {
  docker compose up -d worker | Out-Null
  docker compose exec -T postgres psql -U postgres -d $db -c "DELETE FROM compartido.eventos_procesados WHERE id_evento='$id'; DELETE FROM compartido.bandeja_salida WHERE id='$id'; DELETE FROM perfiles.propietarios WHERE id='$id'" | Out-Null
}
