$ErrorActionPreference = 'Stop'

docker version --format 'client={{.Client.Version}} server={{.Server.Version}} os={{.Server.Os}} arch={{.Server.Arch}}'
if ($LASTEXITCODE -ne 0) { throw 'Docker daemon no disponible' }

docker compose config --quiet
if ($LASTEXITCODE -ne 0) { throw 'docker compose config no es válido' }
'compose_config_exit=0'
docker compose ps --all
if ($LASTEXITCODE -ne 0) { throw 'No se pudo consultar docker compose ps' }

foreach ($path in @('/health/live', '/health/ready')) {
  $response = Invoke-WebRequest -Uri "http://localhost:8081$path" -TimeoutSec 5
  "$path=$($response.StatusCode)"
}

docker compose exec -T postgres psql -U postgres -d rimaypet -Atc "select version(); select 'migrations='||count(*) from compartido.migraciones"
if ($LASTEXITCODE -ne 0) { throw 'PostgreSQL o la tabla de migraciones no disponible' }
