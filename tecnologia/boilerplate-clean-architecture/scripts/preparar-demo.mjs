// Prepara dos cuentas de demostración (dueño y vecino), con ubicación cercana, y una mascota del dueño.
// Usa solo la API pública. Es idempotente: si un usuario ya existe, solo inicia sesión.
// Uso:  DEMO_CLAVE='UnaClaveSegura-123' node scripts/preparar-demo.mjs https://tu-dominio
const base = (process.argv[2] ?? process.env.BASE_URL ?? '').replace(/\/$/, '');
const clave = process.env.DEMO_CLAVE;
if (!base || !clave) { console.error('Uso: DEMO_CLAVE=... node scripts/preparar-demo.mjs https://tu-dominio'); process.exit(2); }
if (clave.length < 10) { console.error('DEMO_CLAVE debe tener 10 caracteres o más.'); process.exit(2); }

const api = (ruta, opciones = {}) => fetch(`${base}/api/v1${ruta}`, {
  ...opciones,
  headers: { 'Content-Type': 'application/json', ...(opciones.headers ?? {}) },
});

async function asegurarUsuario(correo, nombre) {
  const r = await api('/auth/register', { method: 'POST', body: JSON.stringify({ correo, contrasena: clave, nombre }) });
  if (![201, 409].includes(r.status)) throw new Error(`Registro de ${correo}: HTTP ${r.status}`);
  const l = await api('/auth/login', { method: 'POST', body: JSON.stringify({ correo, contrasena: clave }) });
  if (!l.ok) throw new Error(`Inicio de sesión de ${correo}: HTTP ${l.status}`);
  return (await l.json()).accessToken;
}

const duenio = await asegurarUsuario('demo.duenio@rimaypet.test', 'Dueño de demostración');
const vecino = await asegurarUsuario('demo.vecino@rimaypet.test', 'Vecino de demostración');

const ubicar = (token, latitud, longitud, radioKm) => api('/owners/me/location', {
  method: 'PUT', headers: { Authorization: `Bearer ${token}` }, body: JSON.stringify({ latitud, longitud, radioKm }),
});
for (const [nombre, r] of [['dueño', await ubicar(duenio, -13.1588, -74.2232, 3)], ['vecino', await ubicar(vecino, -13.1600, -74.2250, 5)]]) {
  if (r.status !== 204) throw new Error(`Ubicación de ${nombre}: HTTP ${r.status}`);
}

const lista = await (await api('/pets', { headers: { Authorization: `Bearer ${duenio}` } })).json();
let mascota = Array.isArray(lista) ? lista.find((m) => m.nombre === 'Canela') : undefined;
if (!mascota) {
  const c = await api('/pets', { method: 'POST', headers: { Authorization: `Bearer ${duenio}` }, body: JSON.stringify({ nombre: 'Canela', especie: 'perro', raza: 'mestiza' }) });
  if (c.status !== 201) throw new Error(`Crear mascota: HTTP ${c.status}`);
  mascota = await c.json();
}

console.log('Datos de demostración listos.');
console.log(`  Dueño : demo.duenio@rimaypet.test  (clave: la de DEMO_CLAVE)`);
console.log(`  Vecino: demo.vecino@rimaypet.test  (clave: la de DEMO_CLAVE)`);
console.log(`  Mascota del dueño: ${mascota.nombre} (${mascota.id})`);
