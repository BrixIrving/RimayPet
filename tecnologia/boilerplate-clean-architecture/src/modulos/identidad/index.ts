import { RegistrarUsuario, IniciarSesion, RenovarToken, CerrarSesion } from "./aplicacion/casos-de-uso.ts";
import type { DependenciasIdentidad } from "./aplicacion/casos-de-uso.ts";
import { ControladorIdentidad } from "./presentacion/controlador-identidad.ts";
import { FiltroAutenticacion } from "./presentacion/filtro-autenticacion.ts";

export type { IdentidadAutenticada } from "./presentacion/filtro-autenticacion.ts";
export interface IdentidadFachada {
  controlador: ControladorIdentidad;
  autenticar(cabecera: string | undefined): ReturnType<FiltroAutenticacion["autenticar"]>;
}

export function crearModuloIdentidad(d: DependenciasIdentidad): IdentidadFachada {
  const emisor = new FiltroAutenticacion(d.emisor);
  return {
    controlador: new ControladorIdentidad(new RegistrarUsuario(d), new IniciarSesion(d), new RenovarToken(d), new CerrarSesion(d), d),
    autenticar: (cabecera) => emisor.autenticar(cabecera),
  };
}
