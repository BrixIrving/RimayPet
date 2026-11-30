import { describe, test, expect } from "@jest/globals";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, dirname, resolve, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const raiz = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const modulosDir = join(raiz, "modulos");

function archivos(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .flatMap((n) => {
      const p = join(dir, n);
      return statSync(p).isDirectory() ? archivos(p) : [p];
    })
    .filter((p) => p.endsWith(".ts"));
}

function importaciones(f: string): string[] {
  return [...readFileSync(f, "utf8").matchAll(/(?:from|import)\s+["']([^"']+)["']/g)].map((m) => m[1]!);
}

/** Devuelve { modulo, capa, resto } de una ruta dentro de src/modulos/<modulo>/<capa>/... */
function ubicar(ruta: string) {
  const rel = relative(modulosDir, ruta).split(sep);
  return rel.length >= 2 && !rel[0]!.startsWith("..") ? { modulo: rel[0]!, capa: rel[1]!, resto: rel.slice(1) } : null;
}

const modulos = readdirSync(modulosDir);
const PERMITIDAS: Record<string, string[]> = {
  identidad: [],
  perfiles: ["identidad"],
  publicaciones: ["perfiles"],
  mensajeria: ["perfiles"],
  alertas: ["perfiles"],
  notificaciones: ["perfiles"],
};

describe("Arquitectura del monolito modular", () => {
  test("R6: el Dominio solo importa archivos de su propio dominio", () => {
    for (const m of modulos) {
      for (const f of archivos(join(modulosDir, m, "dominio"))) {
        for (const i of importaciones(f)) {
          expect(i.startsWith("./")).toBe(true);
        }
      }
    }
  });

  test("R4: Aplicación no depende de Infraestructura ni de Presentación", () => {
    for (const m of modulos) {
      for (const f of archivos(join(modulosDir, m, "aplicacion"))) {
        for (const i of importaciones(f)) {
          expect(/infraestructura|presentacion/.test(i)).toBe(false);
        }
      }
    }
  });

  test("R2: un módulo solo usa a otro mediante su fachada (index.ts)", () => {
    for (const m of modulos) {
      for (const f of archivos(join(modulosDir, m))) {
        for (const i of importaciones(f)) {
          if (!i.startsWith(".")) continue;
          const destino = ubicar(resolve(dirname(f), i));
          if (destino && destino.modulo !== m) {
            expect(destino.resto.join("/")).toBe("index.ts");
          }
        }
      }
    }
  });

  test("R3: las dependencias entre módulos coinciden con la matriz permitida y no forman ciclos", () => {
    const grafo: Record<string, Set<string>> = {};
    for (const m of modulos) {
      grafo[m] = new Set();
      for (const f of archivos(join(modulosDir, m))) {
        for (const i of importaciones(f)) {
          if (!i.startsWith(".")) continue;
          const d = ubicar(resolve(dirname(f), i));
          if (d && d.modulo !== m) grafo[m]!.add(d.modulo);
        }
      }
      for (const dep of grafo[m]!) {
        expect(PERMITIDAS[m] ?? []).toContain(dep);
      }
    }
    const visitado = new Set<string>();
    const pila = new Set<string>();
    const ciclo = (n: string): boolean => {
      if (pila.has(n)) return true;
      if (visitado.has(n)) return false;
      visitado.add(n);
      pila.add(n);
      for (const v of grafo[n] ?? []) {
        if (ciclo(v)) return true;
      }
      pila.delete(n);
      return false;
    };
    for (const m of modulos) {
      expect(ciclo(m)).toBe(false);
    }
  });

  test("el núcleo compartido no depende de ningún módulo", () => {
    for (const f of archivos(join(raiz, "compartido"))) {
      for (const i of importaciones(f)) {
        expect(i.includes("modulos")).toBe(false);
      }
    }
  });
});
