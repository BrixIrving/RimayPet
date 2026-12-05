import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const carpeta = dirname(fileURLToPath(import.meta.url));
const base = (process.env.BASE_URL || 'http://localhost:8080').replace(/\/$/, '');
const cantidad = Number(process.env.K6_TEST_USERS || 2000);
const concurrencia = Number(process.env.K6_SEED_CONCURRENCY || 8);
const corrida = process.env.K6_RUN_ID || new Date().toISOString().replace(/\D/g, '').slice(0, 14);
const contrasena = process.env.K6_TEST_PASSWORD || 'RimayPet-Carga-2026!';

if (!Number.isInteger(cantidad) || cantidad < 1 || cantidad > 2000) throw new Error('K6_TEST_USERS debe ser un entero entre 1 y 2000.');
if (!Number.isInteger(concurrencia) || concurrencia < 1 || concurrencia > 32) throw new Error('K6_SEED_CONCURRENCY debe estar entre 1 y 32.');

async function solicitar(ruta, { metodo = 'GET', cuerpo, token, reintentos = 4 } = {}) {
  let ultimo;
  for (let intento = 0; intento <= reintentos; intento++) {
    try {
      const respuesta = await fetch(`${base}${ruta}`, {
        method: metodo,
        headers: {
          ...(cuerpo === undefined ? {} : { 'Content-Type': 'application/json' }),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        ...(cuerpo === undefined ? {} : { body: JSON.stringify(cuerpo) }),
      });
      const texto = await respuesta.text();
      const datos = texto ? JSON.parse(texto) : undefined;
      if (respuesta.ok) return datos;
      if ((respuesta.status === 500 || (respuesta.status === 422 && /propietario no existe/i.test(datos?.detail || ''))) && intento < reintentos) {
        await new Promise((aceptar) => setTimeout(aceptar, 500 * (intento + 1)));
        ultimo = new Error(`${metodo} ${ruta}: HTTP ${respuesta.status}`);
        continue;
      }
      throw new Error(`${metodo} ${ruta}: HTTP ${respuesta.status}: ${JSON.stringify(datos)}`);
    } catch (error) {
      ultimo = error;
      if (intento < reintentos && /fetch failed|ECONNRESET|ECONNREFUSED/.test(String(error))) {
        await new Promise((aceptar) => setTimeout(aceptar, 500 * (intento + 1)));
        continue;
      }
      if (intento >= reintentos) throw error;
      if (!(error instanceof SyntaxError)) throw error;
    }
  }
  throw ultimo;
}

async function conLimite(items, limite, ejecutar) {
  let siguiente = 0;
  const trabajadores = Array.from({ length: Math.min(limite, items.length) }, async () => {
    while (true) {
      const indice = siguiente++;
      if (indice >= items.length) return;
      await ejecutar(items[indice], indice);
    }
  });
  await Promise.all(trabajadores);
}

const sesiones = Array(cantidad);
console.log(`Sembrando ${cantidad} usuarios en ${base} (corrida ${corrida}, concurrencia ${concurrencia})`);
await conLimite(Array.from({ length: cantidad }, (_, indice) => indice), concurrencia, async (indice) => {
  const correo = `k6-${corrida}-${String(indice + 1).padStart(4, '0')}@rimaypet.test`;
  await solicitar('/api/v1/auth/register', { metodo: 'POST', cuerpo: { correo, contrasena } });
  const tokens = await solicitar('/api/v1/auth/login', { metodo: 'POST', cuerpo: { correo, contrasena } });
  const mascota = await solicitar('/api/v1/pets', {
    metodo: 'POST', token: tokens.accessToken,
    cuerpo: { nombre: `Mascota de carga ${indice + 1}`, especie: indice % 2 ? 'gato' : 'perro' },
    reintentos: 30,
  });
  sesiones[indice] = { token: tokens.accessToken, refreshToken: tokens.refreshToken, idMascota: mascota.id, correo };
  if ((indice + 1) % 100 === 0 || indice + 1 === cantidad) console.log(`Usuarios preparados: ${indice + 1}/${cantidad}`);
});

const mascotaCentral = sesiones[0].idMascota;
await conLimite(sesiones, concurrencia, async (sesion) => {
  await solicitar(`/api/v1/follows/${mascotaCentral}`, { metodo: 'POST', token: sesion.token });
});
await solicitar('/api/v1/posts', {
  metodo: 'POST', token: sesiones[0].token,
  cuerpo: { idMascota: mascotaCentral, texto: 'Publicación común para la prueba de carga k6.', medios: [] },
});

const idsAlertas = [];
await conLimite(sesiones.slice(0, Math.min(10, cantidad)), Math.min(4, concurrencia), async (sesion, indice) => {
  const alerta = await solicitar('/api/v1/alerts', {
    metodo: 'POST', token: sesion.token,
    cuerpo: { idMascota: sesion.idMascota, descripcion: `Alerta de carga ${corrida}-${indice + 1}`, latitud: -13.1588, longitud: -74.2232, radioKm: 3 },
  });
  idsAlertas[indice] = alerta.id;
});

await mkdir(carpeta, { recursive: true });
await Promise.all([
  writeFile(resolve(carpeta, 'tokens.json'), `${JSON.stringify(sesiones.map(({ token, refreshToken, idMascota, correo }) => ({ token, refreshToken, idMascota, correo })), null, 2)}\n`),
  writeFile(resolve(carpeta, 'mascotas.json'), `${JSON.stringify(sesiones.map(({ token, refreshToken, idMascota, correo }) => ({ token, refreshToken, idMascota, correo })), null, 2)}\n`),
  writeFile(resolve(carpeta, 'alertas.json'), `${JSON.stringify(idsAlertas, null, 2)}\n`),
]);
console.log(`Archivos locales listos: ${cantidad} tokens/mascotas, ${idsAlertas.length} alertas.`);
