// Prueba rápida de humo: la API responde y el balanceador reparte.
import http from 'k6/http';
import { check } from 'k6';

export const options = { vus: 5, duration: '15s', thresholds: { http_req_failed: ['rate<0.01'] } };
const BASE = __ENV.BASE_URL || 'http://localhost:8080';

export default function () {
  const r = http.get(`${BASE}/health/live`);
  check(r, { 'vivo (200)': (x) => x.status === 200 });
  const s = http.get(`${BASE}/health/ready`);
  check(s, { 'lista (200)': (x) => x.status === 200 });
}
