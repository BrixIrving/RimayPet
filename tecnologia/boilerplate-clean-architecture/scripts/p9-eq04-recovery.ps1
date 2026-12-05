$ErrorActionPreference = 'Stop'
$container = 'boilerplate-clean-architecture-api-a-1'
$running = docker inspect --format '{{.State.Running}}' $container
if ($LASTEXITCODE -ne 0 -or $running -ne 'true') { throw 'api-a debe estar saludable antes de iniciar el procedimiento EQ-04' }

docker kill $container
if ($LASTEXITCODE -ne 0) { throw 'docker kill no terminó correctamente' }
$stateAfterKill = docker inspect --format '{{.State.Status}}' $container
$restartPolicy = docker inspect --format '{{.HostConfig.RestartPolicy.Name}}' $container
"post_kill_state=$stateAfterKill restart_policy=$restartPolicy"

$timer = [System.Diagnostics.Stopwatch]::StartNew()
docker compose up -d api-a
if ($LASTEXITCODE -ne 0) { throw 'docker compose up -d api-a falló' }
do {
  Start-Sleep -Milliseconds 500
  $health = docker inspect --format '{{.State.Health.Status}}' $container
} until ($health -eq 'healthy' -or $timer.Elapsed.TotalSeconds -gt 60)
$timer.Stop()
"manual_recovery_status=$health seconds=$([math]::Round($timer.Elapsed.TotalSeconds,3))"
if ($health -ne 'healthy') { throw 'api-a no recuperó health-ready dentro de 60 s' }
