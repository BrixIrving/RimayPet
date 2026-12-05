import { mkdirSync, writeFileSync } from "node:fs";
import { generateKeyPairSync } from "node:crypto";
import { join, resolve } from "node:path";

const carpeta = resolve(process.cwd(), ".dev-keys");
mkdirSync(carpeta, { recursive: true });
const { privateKey, publicKey } = generateKeyPairSync("rsa", {
  modulusLength: 2048,
  publicKeyEncoding: { type: "spki", format: "pem" },
  privateKeyEncoding: { type: "pkcs8", format: "pem" },
});
writeFileSync(join(carpeta, "jwt-private.pem"), privateKey, { mode: 0o600 });
writeFileSync(join(carpeta, "jwt-public.pem"), publicKey, { mode: 0o644 });
writeFileSync(join(carpeta, "docker.env"), [
  `JWT_PRIVATE_KEY='${privateKey.trimEnd()}'`,
  `JWT_PUBLIC_KEY='${publicKey.trimEnd()}'`,
].join("\n") + "\n", { mode: 0o600 });
writeFileSync(join(carpeta, "cargar-claves.ps1"), [
  "$env:JWT_PRIVATE_KEY = Get-Content -Raw (Join-Path $PSScriptRoot 'jwt-private.pem')",
  "$env:JWT_PUBLIC_KEY = Get-Content -Raw (Join-Path $PSScriptRoot 'jwt-public.pem')",
].join("\n") + "\n");
writeFileSync(join(carpeta, "cargar-claves.sh"), [
  'export JWT_PRIVATE_KEY="$(cat "$(dirname "${BASH_SOURCE[0]}")/jwt-private.pem")"',
  'export JWT_PUBLIC_KEY="$(cat "$(dirname "${BASH_SOURCE[0]}")/jwt-public.pem")"',
].join("\n") + "\n");
console.log(`Claves de desarrollo creadas dentro de ${carpeta}. Carga cargar-claves.ps1 o cargar-claves.sh antes de iniciar la API; Compose usa docker.env.`);
