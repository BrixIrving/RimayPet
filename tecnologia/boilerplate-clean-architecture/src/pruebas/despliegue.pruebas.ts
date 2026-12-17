import { describe, expect, test } from "@jest/globals";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const composeB = parse(readFileSync(resolve(raiz, "deploy/compose.server-b.yml"), "utf8")) as {
  services: { respaldo: { environment: Record<string, unknown>; healthcheck: { test: string[] } } };
};
const produccion = readFileSync(resolve(raiz, "deploy/produccion.sh"), "utf8");
const operacion = readFileSync(resolve(raiz, "deploy/OPERACION-PRODUCCION.md"), "utf8");
const workflow = readFileSync(resolve(raiz, "../../.github/workflows/produccion.yml"), "utf8");

describe("Despliegue productivo", () => {
  test("CA-INT-04: BACKUP_MODE se configura en Compose y conserva OCI como valor predeterminado", () => {
    expect(composeB.services.respaldo.environment.BACKUP_MODE).toBe("${BACKUP_MODE:-oci}");
    expect(produccion).toContain('backup_mode="${BACKUP_MODE:-oci}"');
    expect(produccion).toContain("BACKUP_MODE=$backup_mode");
    expect(operacion).toContain("`BACKUP_MODE` acepta `oci` o `local`");
  });

  test("EQ-06: publica la imagen especializada y comprueba el RPO del servicio de respaldos", () => {
    const dockerfile = readFileSync(resolve(raiz, "Dockerfile.respaldo"), "utf8");
    expect(workflow).toContain("IMAGE_NAME: ghcr.io/brixirving/rimaypet");
    expect(workflow).toContain("file: tecnologia/boilerplate-clean-architecture/Dockerfile.respaldo");
    expect(dockerfile).toContain("node:24-bookworm-slim");
    expect(dockerfile).toContain("postgresql-client-19");
    expect(dockerfile).toContain('CMD ["node", "scripts/respaldo-programado.mjs"]');
    expect(composeB.services.respaldo.environment.BACKUP_RETRY_INTERVAL_MINUTES).toBe(15);
    expect(composeB.services.respaldo.environment.BACKUP_LOCAL_RETENTION_DAYS).toBe(7);
    expect(composeB.services.respaldo.healthcheck.test).toContain("scripts/verificar-rpo.mjs");
    expect(produccion).toContain("up -d --wait --wait-timeout 180 postgres api-b");
    expect(produccion).toContain("up -d respaldo");
    expect(operacion).toContain("inicia el servicio de respaldo sin bloquear el despliegue");
  });

  test("CA-INT-05: copia frontend/dist al servidor A antes de actualizar sus servicios", () => {
    const prepararWeb = produccion.indexOf('ssh "${ssh_args[@]}" "$host_a" "mkdir -p \'$remote_dir/web\'"');
    const copiarWeb = produccion.indexOf('scp -r "${ssh_args[@]}" "$frontend_dist/." "$host_a:$remote_dir/web/"');
    const actualizarA = produccion.lastIndexOf("\ndeploy_a\n");

    expect(produccion).toContain('frontend_dist="$repo_dir/frontend/dist"');
    expect(prepararWeb).toBeGreaterThanOrEqual(0);
    expect(copiarWeb).toBeGreaterThan(prepararWeb);
    expect(actualizarA).toBeGreaterThan(copiarWeb);
    expect(operacion).toContain("antes de recargar Caddy");
  });
});
