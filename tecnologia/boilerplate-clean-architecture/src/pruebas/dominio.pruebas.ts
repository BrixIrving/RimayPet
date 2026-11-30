import test from "node:test";
import assert from "node:assert/strict";
import { ReporteMascotaPerdida } from "../modulos/alertas/dominio/reporte.ts";
import { ErrorDeDominio } from "../modulos/alertas/dominio/errores.ts";
import { RadioAlerta } from "../modulos/perfiles/dominio/radio-alerta.ts";
import { ErrorDePerfiles } from "../modulos/perfiles/dominio/errores.ts";

const base = { id: "r1", idMascota: "m1", idPropietario: "u1", nombreMascota: "Canela", latitud: -13.16, longitud: -74.22, radioKm: 5 };

test("un reporte nuevo nace en estado perdida", () => {
  assert.equal(ReporteMascotaPerdida.crear(base).estado, "perdida");
});
test("rechaza ubicaciones fuera de rango", () => {
  assert.throws(() => ReporteMascotaPerdida.crear({ ...base, latitud: 95 }), ErrorDeDominio);
  assert.throws(() => ReporteMascotaPerdida.crear({ ...base, longitud: -200 }), ErrorDeDominio);
});
test("el radio del reporte debe estar entre 0,5 y 20 km", () => {
  assert.throws(() => ReporteMascotaPerdida.crear({ ...base, radioKm: 50 }), ErrorDeDominio);
  assert.throws(() => ReporteMascotaPerdida.crear({ ...base, radioKm: 0.1 }), ErrorDeDominio);
});
test("un reporte encontrado no puede cambiar de estado ni volver a perdida", () => {
  const r = ReporteMascotaPerdida.crear(base);
  assert.throws(() => r.cambiarEstado("perdida"), ErrorDeDominio);
  r.cambiarEstado("encontrada");
  assert.throws(() => r.cambiarEstado("avistada"), ErrorDeDominio);
});
test("el radio de alerta del usuario valida su rango (HU15)", () => {
  assert.throws(() => new RadioAlerta(25), ErrorDePerfiles);
  assert.equal(new RadioAlerta(3).km, 3);
});
