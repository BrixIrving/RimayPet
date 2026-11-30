import { describe, test, expect } from "@jest/globals";
import { ReporteMascotaPerdida } from "../modulos/alertas/dominio/reporte.ts";
import { ErrorDeDominio } from "../modulos/alertas/dominio/errores.ts";
import { RadioAlerta } from "../modulos/perfiles/dominio/radio-alerta.ts";
import { ErrorDePerfiles } from "../modulos/perfiles/dominio/errores.ts";

const base = {
  id: "r1",
  idMascota: "m1",
  idPropietario: "u1",
  nombreMascota: "Canela",
  latitud: -13.16,
  longitud: -74.22,
  radioKm: 5,
};

describe("Dominio de Alertas y Perfiles", () => {
  test("un reporte nuevo nace en estado perdida", () => {
    expect(ReporteMascotaPerdida.crear(base).estado).toBe("perdida");
  });

  test("rechaza ubicaciones fuera de rango", () => {
    expect(() => ReporteMascotaPerdida.crear({ ...base, latitud: 95 })).toThrow(ErrorDeDominio);
    expect(() => ReporteMascotaPerdida.crear({ ...base, longitud: -200 })).toThrow(ErrorDeDominio);
  });

  test("el radio del reporte debe estar entre 0,5 y 20 km", () => {
    expect(() => ReporteMascotaPerdida.crear({ ...base, radioKm: 50 })).toThrow(ErrorDeDominio);
    expect(() => ReporteMascotaPerdida.crear({ ...base, radioKm: 0.1 })).toThrow(ErrorDeDominio);
  });

  test("un reporte encontrado no puede cambiar de estado ni volver a perdida", () => {
    const r = ReporteMascotaPerdida.crear(base);
    expect(() => r.cambiarEstado("perdida")).toThrow(ErrorDeDominio);
    r.cambiarEstado("encontrada");
    expect(() => r.cambiarEstado("avistada")).toThrow(ErrorDeDominio);
  });

  test("el radio de alerta del usuario valida su rango (HU15)", () => {
    expect(() => new RadioAlerta(25)).toThrow(ErrorDePerfiles);
    expect(new RadioAlerta(3).km).toBe(3);
  });
});
