$ErrorActionPreference = 'Stop'

# Simulación local reversible: construye imagen candidata, guarda una etiqueta
# anterior y conmuta la etiqueta activa. No reemplaza un despliegue en servidor.
$repo = Split-Path -Parent $PSScriptRoot
$tag = Get-Date -Format 'yyyyMMddHHmmss'
$candidate = "rimaypet:p9-candidato-$tag"
$previous = "rimaypet:p9-anterior-$tag"
$active = 'rimaypet:p9-simulada-activa'

$buildWatch = [System.Diagnostics.Stopwatch]::StartNew()
docker build --tag $candidate $repo
if ($LASTEXITCODE -ne 0) { throw "docker build terminó con código $LASTEXITCODE" }
$buildWatch.Stop()

# El mismo artefacto local representa la versión previa y la candidata para
# medir la operación de cambio de etiqueta, no su comportamiento en producción.
docker tag $candidate $previous
if ($LASTEXITCODE -ne 0) { throw "docker tag anterior terminó con código $LASTEXITCODE" }
$deployWatch = [System.Diagnostics.Stopwatch]::StartNew()
docker tag $candidate $active
if ($LASTEXITCODE -ne 0) { throw "docker tag despliegue terminó con código $LASTEXITCODE" }
$deployWatch.Stop()

$rollbackWatch = [System.Diagnostics.Stopwatch]::StartNew()
docker tag $previous $active
if ($LASTEXITCODE -ne 0) { throw "docker tag rollback terminó con código $LASTEXITCODE" }
$rollbackWatch.Stop()

Write-Output "Candidato=$candidate"
Write-Output "Anterior=$previous"
Write-Output "Activa=$active"
Write-Output "BuildSegundos=$([math]::Round($buildWatch.Elapsed.TotalSeconds, 3))"
Write-Output "ConmutacionDespliegueSegundos=$([math]::Round($deployWatch.Elapsed.TotalSeconds, 3))"
Write-Output "RollbackSegundos=$([math]::Round($rollbackWatch.Elapsed.TotalSeconds, 3))"
