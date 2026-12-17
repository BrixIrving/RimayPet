// Prepara dos cuentas de demostración (dueño y vecino), con ubicación cercana, y una mascota del dueño.
// Usa solo endpoints públicos de la API. DEMO_CLAVE nunca se imprime ni se guarda aquí.
// Uso: DEMO_CLAVE='UnaClaveSegura-123' node scripts/preparar-demo.mjs https://tu-dominio
const argumento = process.argv[2];
const clave = process.env.DEMO_CLAVE;
if (!argumento || !clave) { console.error('Uso: DEMO_CLAVE=... node scripts/preparar-demo.mjs https://tu-dominio'); process.exit(2); }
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

const duenio = await asegurarUsuario('demo.duenio@rimaypet.test');
const vecino = await asegurarUsuario('demo.vecino@rimaypet.test');

const ubicar = (usuario, latitud, longitud, radioKm) => api('/owners/me/location', {
  method: 'PUT', headers: { Authorization: `Bearer ${usuario.token}` }, body: JSON.stringify({ latitud, longitud, radioKm }),
});
for (const [nombre, r] of [['dueño', await ubicar(duenio, -13.1588, -74.2232, 3)], ['vecino', await ubicar(vecino, -13.1600, -74.2250, 5)]]) {
  if (r.status !== 200) throw new Error(`Ubicación de ${nombre}: HTTP ${r.status}`);
}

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
console.log(`  Dueño: ${duenio.creado ? 'creado' : 'ya existía'} (demo.duenio@rimaypet.test)`);
console.log(`  Vecino: ${vecino.creado ? 'creado' : 'ya existía'} (demo.vecino@rimaypet.test)`);
console.log(`  Mascota Canela: ${mascotaCreada ? 'creada' : 'ya existía'} (${mascota.id})`);
