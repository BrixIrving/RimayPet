import { readFile, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const carpeta = dirname(fileURLToPath(import.meta.url));
const base = (process.env.BASE_URL || 'http://localhost:8080').replace(/\/$/, '');
const usuarios = JSON.parse(await readFile(resolve(carpeta, 'mascotas.json'), 'utf8'));
const corrida = process.env.K6_RUN_ID;
const contrasena = process.env.K6_TEST_PASSWORD || 'RimayPet-Carga-2026!';
const concurrencia = Number(process.env.K6_SEED_CONCURRENCY || 8);
if (!corrida && usuarios.some((u) => !u.correo)) throw new Error('K6_RUN_ID es obligatorio para cuentas antiguas sin correo en mascotas.json.');

let siguiente = 0;
await Promise.all(Array.from({ length: Math.min(concurrencia, usuarios.length) }, async () => {
  while (true) {
    const indice = siguiente++;
    if (indice >= usuarios.length) return;
    const u = usuarios[indice];
    const correo = u.correo || `k6-${corrida}-${String(indice + 1).padStart(4, '0')}@rimaypet.test`;
    const r = await fetch(`${base}/api/v1/auth/login`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ correo, contrasena }),
    });
    if (!r.ok) throw new Error(`No se pudo renovar la sesión ${indice + 1}: HTTP ${r.status}`);
    const tokens = await r.json();
    usuarios[indice] = { ...u, correo, token: tokens.accessToken, refreshToken: tokens.refreshToken };
    if ((indice + 1) % 250 === 0 || indice + 1 === usuarios.length) console.log(`Sesiones renovadas: ${indice + 1}/${usuarios.length}`);
  }
}));

await Promise.all([
  writeFile(resolve(carpeta, 'mascotas.json'), `${JSON.stringify(usuarios, null, 2)}\n`),
  writeFile(resolve(carpeta, 'tokens.json'), `${JSON.stringify(usuarios.map(({ token, refreshToken, idMascota, correo }) => ({ token, refreshToken, idMascota, correo })), null, 2)}\n`),
]);
console.log(`Sesiones frescas guardadas para ${usuarios.length} usuarios.`);
