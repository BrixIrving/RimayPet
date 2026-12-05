const base = process.env.BASE_URL ?? "http://localhost:8081";
const duracionMs = Number(process.env.P9_DURACION_MS ?? 35_000);
const concurrencia = Number(process.env.P9_CONCURRENCIA ?? 20);
const maxErroresPorcentaje = Number(process.env.P9_MAX_ERRORES_PORCENTAJE ?? 1);
const maxP95Ms = Number(process.env.P9_MAX_P95_MS ?? 2_000);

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
const porcentajeFallidas = resultados.length ? fallidas * 100 / resultados.length : 0;
const ordenadas = resultados.map(({ ms }) => ms).sort((a, b) => a - b);
const p95 = ordenadas[Math.max(0, Math.ceil(ordenadas.length * 0.95) - 1)] ?? 0;
const cumple = resultados.length > 0 && porcentajeFallidas < maxErroresPorcentaje && p95 <= maxP95Ms;
console.log(`EQ-04: ${cumple ? "PASA" : "NO PASA"}`);
console.log(`base=${base}`);
console.log(`concurrencia=${concurrencia}`);
console.log(`solicitudes=${resultados.length}`);
console.log(`fallidas=${fallidas}`);
console.log(`porcentaje_fallidas=${porcentajeFallidas.toFixed(3)} umbral_menor_que=${maxErroresPorcentaje}`);
console.log(`p95_ms=${p95}`);
console.log(`umbral_p95_ms=${maxP95Ms}`);
console.log(`inicio=${new Date(inicio).toISOString()}`);
console.log(`fin=${new Date().toISOString()}`);
if (!cumple) process.exitCode = 1;
