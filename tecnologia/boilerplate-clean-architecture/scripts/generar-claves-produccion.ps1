# Genera una pareja RSA de producción en el entorno de la sesión actual.
# Cargarlo con dot-source: . .\scripts\generar-claves-produccion.ps1
# No escribe claves a archivos ni las imprime.

$ErrorActionPreference = "Stop"

if (-not [string]::IsNullOrWhiteSpace($env:JWT_PRIVATE_KEY) -or -not [string]::IsNullOrWhiteSpace($env:JWT_PUBLIC_KEY)) {
  throw "JWT_PRIVATE_KEY o JWT_PUBLIC_KEY ya está definida en esta sesión. Abre una sesión PowerShell limpia para generar una nueva pareja y evitar sobrescribir claves existentes."
}

$codigoNode = @'
import { generateKeyPairSync } from 'node:crypto';
const par = generateKeyPairSync('rsa', {
  modulusLength: 3072,
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  publicKeyEncoding: { type: 'spki', format: 'pem' },
});
process.stdout.write(JSON.stringify(par));
'@

$salida = & node --input-type=module -e $codigoNode
if ($LASTEXITCODE -ne 0) {
  throw "No se pudo generar la pareja RSA. Comprueba que Node.js está instalado."
}

$par = ($salida -join "`n") | ConvertFrom-Json
if ([string]::IsNullOrWhiteSpace($par.privateKey) -or [string]::IsNullOrWhiteSpace($par.publicKey)) {
  throw "Node.js no devolvió una pareja RSA válida."
}

$env:JWT_PRIVATE_KEY = $par.privateKey
$env:JWT_PUBLIC_KEY = $par.publicKey
Remove-Variable par, salida, codigoNode
Write-Host "Pareja RSA de 3072 bits generada en JWT_PRIVATE_KEY y JWT_PUBLIC_KEY para esta sesión. No se creó ningún archivo."
