// Prepara cuentas de presentación nuevas, con ubicación cercana, y la mascota del dueño.
// Usa solo endpoints públicos de la API. DEMO_CLAVE nunca se imprime ni se guarda aquí.
// Define DEMO_CLAVE en el entorno y ejecuta: node scripts/preparar-demo.mjs https://tu-dominio
const argumento = process.argv[2];
const clave = process.env.DEMO_CLAVE;
if (!argumento || !clave) { console.error('Uso: define DEMO_CLAVE en el entorno y ejecuta node scripts/preparar-demo.mjs https://tu-dominio'); process.exit(2); }
if (clave.length < 10) { console.error('DEMO_CLAVE debe tener 10 caracteres o más.'); process.exit(2); }

let base;
try {
  const url = new URL(argumento);
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash || url.pathname !== '/') {
    throw new Error();
  }
  base = url.origin;
} catch {
  console.error('Indica el origen de la API, por ejemplo https://mi-dominio (sin rutas ni credenciales).');
  process.exit(2);
}

const api = (ruta, opciones = {}) => fetch(`${base}/api/v1${ruta}`, {
  ...opciones,
  headers: { 'Content-Type': 'application/json', ...(opciones.headers ?? {}) },
});

async function asegurarUsuario(correo) {
  const registro = await api('/auth/register', { method: 'POST', body: JSON.stringify({ correo, contrasena: clave }) });
  if (![201, 409].includes(registro.status)) throw new Error(`Registro de ${correo}: HTTP ${registro.status}`);
  const l = await api('/auth/login', { method: 'POST', body: JSON.stringify({ correo, contrasena: clave }) });
  if (!l.ok) throw new Error(`Inicio de sesión de ${correo}: HTTP ${l.status}`);
  const tokens = await l.json();
  if (typeof tokens.accessToken !== 'string' || !tokens.accessToken) throw new Error(`La API no devolvió accessToken para ${correo}.`);
  return { token: tokens.accessToken, creado: registro.status === 201 };
}

const duenio = await asegurarUsuario('demo.duenio.presentacion@rimaypet.test');
const vecino = await asegurarUsuario('demo.vecino.presentacion@rimaypet.test');

const ubicar = (usuario, latitud, longitud, radioKm) => api('/owners/me/location', {
  method: 'PUT', headers: { Authorization: `Bearer ${usuario.token}` }, body: JSON.stringify({ latitud, longitud, radioKm }),
});

async function fijarUbicacion(nombre, usuario, latitud, longitud, radioKm) {
  const limite = Date.now() + 10 * 60 * 1000;
  let esperaMs = 1000;
  let avisoMostrado = false;
  while (true) {
    const respuesta = await ubicar(usuario, latitud, longitud, radioKm);
    if (respuesta.status === 200) return;

    const texto = await respuesta.text();
    let detalle = texto;
    try {
      const problema = JSON.parse(texto);
      if (typeof problema.detail === 'string') detalle = problema.detail;
    } catch {}

    if (respuesta.status === 422 && detalle === 'El propietario no existe.' && Date.now() < limite) {
      if (!avisoMostrado) {
        console.log(`Esperando a que el worker cree el perfil de ${nombre}...`);
        avisoMostrado = true;
      }
      await new Promise((resolve) => setTimeout(resolve, Math.min(esperaMs, limite - Date.now())));
      esperaMs = Math.min(esperaMs * 2, 30_000);
      continue;
    }

    throw new Error(`Ubicación de ${nombre}: HTTP ${respuesta.status}${detalle ? `: ${detalle}` : ''}`);
  }
}
await fijarUbicacion('dueño', duenio, -13.1588, -74.2232, 3);
await fijarUbicacion('vecino', vecino, -13.1600, -74.2250, 5);

const respuestaMascotas = await api('/pets', { headers: { Authorization: `Bearer ${duenio.token}` } });
if (!respuestaMascotas.ok) throw new Error(`Listar mascotas: HTTP ${respuestaMascotas.status}`);
const lista = await respuestaMascotas.json();
let mascota = Array.isArray(lista.mascotas) ? lista.mascotas.find((m) => m.nombre === 'Canela') : undefined;
let mascotaCreada = false;
if (!mascota) {
  const c = await api('/pets', { method: 'POST', headers: { Authorization: `Bearer ${duenio.token}` }, body: JSON.stringify({ nombre: 'Canela', especie: 'perro' }) });
  if (c.status !== 201) throw new Error(`Crear mascota: HTTP ${c.status}`);
  mascota = await c.json();
  mascotaCreada = true;
}

console.log('Resumen de preparación de datos de demostración:');
console.log(`  API: ${base}`);
console.log(`  Dueño: ${duenio.creado ? 'creado' : 'ya existía'} (demo.duenio.presentacion@rimaypet.test)`);
console.log(`  Vecino: ${vecino.creado ? 'creado' : 'ya existía'} (demo.vecino.presentacion@rimaypet.test)`);
console.log(`  Mascota Canela: ${mascotaCreada ? 'creada' : 'ya existía'} (${mascota.id})`);
