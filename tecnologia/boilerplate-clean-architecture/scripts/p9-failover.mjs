const base = process.env.BASE_URL ?? "http://localhost:8081";
const duracionMs = Number(process.env.P9_DURACION_MS ?? 35_000);
const concurrencia = Number(process.env.P9_CONCURRENCIA ?? 20);

const inicio = Date.now();
const resultados = [];
let detener = false;
const trabajadores = Array.from({ length: concurrencia }, async () => {
  while (!detener) {
    const t0 = Date.now();
    try {
      const response = await fetch(`${base}/health/live`, { signal: AbortSignal.timeout(2_000) });
      resultados.push({ ms: Date.now() - t0, status: response.status });
      await response.body?.cancel();
    } catch {
      resultados.push({ ms: Date.now() - t0, status: 0 });
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
});

await new Promise((resolve) => setTimeout(resolve, duracionMs));
detener = true;
await Promise.all(trabajadores);

const fallidas = resultados.filter(({ status }) => status !== 200).length;
const ordenadas = resultados.map(({ ms }) => ms).sort((a, b) => a - b);
const p95 = ordenadas[Math.max(0, Math.ceil(ordenadas.length * 0.95) - 1)] ?? 0;
console.log(`base=${base}`);
console.log(`concurrencia=${concurrencia}`);
console.log(`solicitudes=${resultados.length}`);
console.log(`fallidas=${fallidas}`);
console.log(`porcentaje_fallidas=${resultados.length ? (fallidas * 100 / resultados.length).toFixed(3) : "0.000"}`);
console.log(`p95_ms=${p95}`);
console.log(`inicio=${new Date(inicio).toISOString()}`);
console.log(`fin=${new Date().toISOString()}`);
