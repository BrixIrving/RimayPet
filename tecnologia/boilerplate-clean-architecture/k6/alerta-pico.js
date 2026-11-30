// Escenario EQ-05: reportar alertas con carga constante y comprobar que la respuesta sigue en 1 s o menos,
// aunque el worker o el servicio de notificaciones estén caídos.
// Requiere mascotas.json con objetos { "token": "...", "idMascota": "..." }.
import http from 'k6/http';
import { check } from 'k6';
import { SharedArray } from 'k6/data';
import { uuidv4 } from 'https://jslib.k6.io/k6-utils/1.4.0/index.js';

const BASE = __ENV.BASE_URL || 'http://localhost:8080';
const mascotas = new SharedArray('mascotas', () => JSON.parse(open('./mascotas.json')));

export const options = {
  scenarios: {
    alertas: { executor: 'constant-arrival-rate', rate: 5, timeUnit: '1s', duration: '2m', preAllocatedVUs: 50, maxVUs: 200 },
  },
  thresholds: {
    'http_req_duration{name:crear_alerta}': ['p(95)<1000'],
    http_req_failed: ['rate<0.01'],
  },
};

export default function () {
  const m = mascotas[Math.floor(Math.random() * mascotas.length)];
  const cuerpo = JSON.stringify({ idMascota: m.idMascota, descripcion: 'Prueba de carga', latitud: -13.1588, longitud: -74.2232, radioKm: 3 });
  const r = http.post(`${BASE}/api/v1/alerts`, cuerpo, {
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${m.token}`, 'Idempotency-Key': uuidv4() },
    tags: { name: 'crear_alerta' },
  });
  check(r, { 'creada (201)': (x) => x.status === 201 });
}
