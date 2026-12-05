// Carga progresiva hasta 2000 usuarios virtuales con el perfil normal (una acción cada ~10 s).
// Mezcla: 70 % feed, 25 % estado público de una alerta, 5 % lecturas de mascotas.
// Requiere tokens.json (tokens de usuarios de prueba) y alertas.json (ids de alertas): los genera el script de siembra.
// IMPORTANTE: ejecutar desde OTRA máquina que la aplicación; si no, el resultado mide la máquina y no la arquitectura.
import http from 'k6/http';
import { check, sleep } from 'k6';
import { SharedArray } from 'k6/data';
import { Counter } from 'k6/metrics';

const BASE = __ENV.BASE_URL || 'http://localhost:8080';
const tokens = new SharedArray('tokens', () => JSON.parse(open('./tokens.json')));
const alertas = new SharedArray('alertas', () => JSON.parse(open('./alertas.json')));
const respuestasNo200 = new Counter('responses_non_200');
let sesion;

const etapa = (objetivo) => [
  { duration: '2m', target: objetivo },
  { duration: '3m', target: objetivo },
];

export const options = {
  scenarios: {
    usuarios: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        ...etapa(250), ...etapa(500), ...etapa(1000), ...etapa(1500), ...etapa(2000),
        { duration: '1m', target: 0 },
      ],
      gracefulRampDown: '30s',
    },
  },
  thresholds: {
    http_req_duration: ['p(95)<2000'],
    http_req_failed: ['rate<0.01'],
  },
};

export default function () {
  if (!sesion) sesion = { ...tokens[(__VU - 1) % tokens.length], renovarAntes: 0 };
  if (Date.now() >= sesion.renovarAntes) {
    const renovacion = http.post(`${BASE}/api/v1/auth/refresh`, JSON.stringify({ refreshToken: sesion.refreshToken }), {
      headers: { 'Content-Type': 'application/json' }, tags: { name: 'renovar_token' },
    });
    const renovacionCorrecta = check(renovacion, { 'renovación aceptada (200)': (x) => x.status === 200 });
    if (renovacionCorrecta) {
      const nuevos = renovacion.json();
      sesion.token = nuevos.accessToken;
      sesion.refreshToken = nuevos.refreshToken;
      sesion.renovarAntes = Date.now() + 10 * 60 * 1000;
    }
  }
  const token = sesion.token;
  const auth = { headers: { Authorization: `Bearer ${token}` } };
  const azar = Math.random();
  let r;
  let tipo;
  if (azar < 0.70) {
    tipo = 'feed';
    r = http.get(`${BASE}/api/v1/feed?limit=20`, { ...auth, tags: { name: 'feed' } });
  } else if (azar < 0.95) {
    tipo = 'estado_publico';
    const id = alertas[Math.floor(Math.random() * alertas.length)];
    r = http.get(`${BASE}/api/v1/alerts/${id}/status`, { tags: { name: 'estado_publico' } });
  } else {
    tipo = 'mascotas';
    r = http.get(`${BASE}/api/v1/pets/${sesion.idMascota}`, { ...auth, tags: { name: 'mascotas' } });
  }
  if (r.status !== 200) respuestasNo200.add(1, { endpoint: tipo, status: String(r.status) });
  check(r, { 'respuesta correcta (200)': (x) => x.status === 200 });
  sleep(8 + Math.random() * 4);
}
