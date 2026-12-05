$ErrorActionPreference = 'Stop'
$database = 'rimaypet_eq06_restore'
$dump = '/tmp/rimaypet-eq06.dump'
$timer = [System.Diagnostics.Stopwatch]::StartNew()
$created = $false

try {
  docker compose exec -T postgres sh -lc "pg_dump -U postgres -Fc rimaypet > $dump"
  if ($LASTEXITCODE -ne 0) { throw 'pg_dump falló' }
  docker compose exec -T postgres createdb -U postgres $database
  if ($LASTEXITCODE -ne 0) { throw 'createdb falló' }
  $created = $true
  docker compose exec -T postgres pg_restore --no-owner -U postgres -d $database $dump
  if ($LASTEXITCODE -ne 0) { throw 'pg_restore falló' }

  $query = "SELECT 'usuarios='||count(*) FROM identidad.usuarios UNION ALL SELECT 'reportes='||count(*) FROM alertas.reportes UNION ALL SELECT 'publicaciones='||count(*) FROM publicaciones.publicaciones UNION ALL SELECT 'outbox='||count(*) FROM compartido.bandeja_salida"
  'ORIGINAL:'
  docker compose exec -T postgres psql -U postgres -d rimaypet -Atc $query
  'RESTAURADA:'
  docker compose exec -T postgres psql -U postgres -d $database -Atc $query
  $timer.Stop()
  "dump_restore_seconds=$([math]::Round($timer.Elapsed.TotalSeconds,3))"
} finally {
  if ($created) { docker compose exec -T postgres dropdb -U postgres $database | Out-Null }
  docker compose exec -T postgres rm -f $dump | Out-Null
  'temporary_database_and_dump_removed=true'
}
