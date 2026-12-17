const propietario = 'BrixIrving';
const repositorio = 'RimayPet';
const sha = process.env.VERCEL_GIT_COMMIT_SHA;
const comprobacionesRequeridas = ['pruebas', 'pwa', 'imagen'];
const tiempoMaximoMs = 10 * 60 * 1000;
const esperaEntreConsultasMs = 20 * 1000;

function salir(estado, mensaje) {
  console.log(`[esperar-ci] ${mensaje}`);
  process.exitCode = estado;
}

if (!sha || !/^[0-9a-f]{40}$/i.test(sha)) {
  console.error('[esperar-ci] VERCEL_GIT_COMMIT_SHA no está disponible o no es válido; se cancela el despliegue.');
  process.exit(2);
}

const url = `https://api.github.com/repos/${propietario}/${repositorio}/commits/${sha}/check-runs?per_page=100`;
const vence = Date.now() + tiempoMaximoMs;

async function esperarCi() {
  while (Date.now() < vence) {
    const respuesta = await fetch(url, {
      headers: {
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'rimaypet-vercel-ci-gate',
      },
      signal: AbortSignal.timeout(10_000),
    });

    if (!respuesta.ok) throw new Error(`GitHub devolvió HTTP ${respuesta.status}`);
    const datos = await respuesta.json();
    const masRecientes = new Map();
    for (const ejecucion of datos.check_runs ?? []) {
      const nombre = ejecucion.name.split('/').at(-1).trim();
      if (!comprobacionesRequeridas.includes(nombre)) continue;
      const existente = masRecientes.get(nombre);
      if (!existente || Date.parse(ejecucion.created_at) > Date.parse(existente.created_at) ||
          (ejecucion.created_at === existente.created_at && Date.parse(ejecucion.updated_at) > Date.parse(existente.updated_at))) {
        masRecientes.set(nombre, ejecucion);
      }
    }

    const estados = comprobacionesRequeridas.map((nombre) => masRecientes.get(nombre));
    if (estados.some((ejecucion) => ejecucion?.status === 'completed' && ejecucion.conclusion !== 'success')) {
      const fallidas = estados
        .filter((ejecucion) => ejecucion?.status === 'completed' && ejecucion.conclusion !== 'success')
        .map((ejecucion) => `${ejecucion.name}: ${ejecucion.conclusion}`)
        .join(', ');
      salir(0, `CI no pasó (${fallidas}); Vercel omite este despliegue.`);
      return;
    }

    if (estados.every((ejecucion) => ejecucion?.status === 'completed' && ejecucion.conclusion === 'success')) {
      salir(1, `CI pasó para ${sha}; Vercel puede continuar con la compilación.`);
      return;
    }

    const pendientes = estados
      .map((ejecucion, i) => ejecucion ? `${ejecucion.name}: ${ejecucion.status}` : `${comprobacionesRequeridas[i]}: esperando`)
      .join(', ');
    console.log(`[esperar-ci] ${pendientes}`);
    await new Promise((resolve) => setTimeout(resolve, esperaEntreConsultasMs));
  }

  throw new Error(`CI no concluyó dentro de ${tiempoMaximoMs / 60_000} minutos`);
}

esperarCi().catch((error) => {
  console.error(`[esperar-ci] ${error instanceof Error ? error.message : 'Error al consultar GitHub'}; se cancela el despliegue.`);
  process.exit(2);
});
