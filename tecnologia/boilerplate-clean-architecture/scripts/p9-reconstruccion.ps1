$ErrorActionPreference = 'Stop'
$project = 'rimaypet-eq10-' + (Get-Date -Format 'HHmmss')
$portDb = '5643'
$portHttp = '8283'
$env:POSTGRES_PORT = $portDb
$env:CADDY_PORT = $portHttp
$url = "http://localhost:$portHttp/health/ready"
$timer = [System.Diagnostics.Stopwatch]::StartNew()
$estado = 'timeout'

try {
  docker compose -p $project config --quiet
  if ($LASTEXITCODE -ne 0) { throw "docker compose config terminó con $LASTEXITCODE" }
  docker compose -p $project up --build -d
  if ($LASTEXITCODE -ne 0) { throw "docker compose up terminó con $LASTEXITCODE" }

  do {
    Start-Sleep -Seconds 2
    try {
      $respuesta = Invoke-WebRequest -Uri $url -TimeoutSec 3
      if ($respuesta.StatusCode -eq 200) { $estado = 'ready' }
    } catch { }
  } until ($estado -eq 'ready' -or $timer.Elapsed.TotalSeconds -gt 600)

  docker compose -p $project ps
  if ($LASTEXITCODE -ne 0) { throw "docker compose ps terminó con $LASTEXITCODE" }
  docker compose -p $project exec -T postgres psql -U postgres -d rimaypet -Atc 'select count(*) from compartido.migraciones'
  if ($LASTEXITCODE -ne 0) { throw 'No se pudieron verificar las migraciones' }
  $timer.Stop()
  "reconstruction_status=$estado seconds=$([math]::Round($timer.Elapsed.TotalSeconds,3))"
  if ($estado -ne 'ready') { throw 'EQ-10 excedió el umbral de 600 segundos' }
} finally {
  docker compose -p $project down -v
  "isolated_project_cleanup_exit=$LASTEXITCODE"
}
