// Fachada pública del módulo Perfiles: único punto de entrada para los demás módulos.
import type { MascotaDto } from "./dominio/propietario.ts";
import { ActualizarMascotaPropia, ActualizarPerfilPropietario, AsegurarPropietario, ConsultarMascotaPropia, CrearPropietario, FijarUbicacionYRadio, ListarMascotasPropias, RegistrarMascota } from "./aplicacion/casos-de-uso.ts";
import { RepositorioPerfilesMemoria } from "./infraestructura/repositorio-perfiles-memoria.ts";
import type { RepositorioPerfiles } from "./aplicacion/ports/repositorio-perfiles.ts";
import { ControladorPerfiles } from "./presentacion/controlador-perfiles.ts";
import type { EventoDominio } from "../../compartido/eventos/evento.ts";
import type { RegistroProcesados } from "../../compartido/eventos/idempotencia.ts";
import { RegistroProcesadosMemoria } from "../../compartido/eventos/idempotencia.ts";

export type { MascotaDto };
export interface PerfilesFachada {
  controlador: ControladorPerfiles;
  consumirUsuarioRegistrado(evento: EventoDominio): Promise<void>;
  crearPropietario(id: string, nombre: string): Promise<void>;
  asegurarPropietario(id: string, nombre: string): Promise<void>;
  registrarMascota(idPropietario: string, nombre: string, especie: string): Promise<{ id: string }>;
  fijarUbicacionYRadio(idPropietario: string, latitud: number, longitud: number, radioKm: number): Promise<void>;
  obtenerMascota(id: string): Promise<MascotaDto | null>;
  listarMascotasPropias(idPropietario: string): Promise<MascotaDto[]>;
  consultarMascotaPropia(idPropietario: string, idMascota: string): Promise<MascotaDto | null>;
  actualizarMascotaPropia(idPropietario: string, idMascota: string, cambios: { nombre?: string; especie?: string }): Promise<MascotaDto | null>;
  obtenerPerfil(idPropietario: string): Promise<{ id: string; nombre: string; fotoUrl: string | null; latitud: number | null; longitud: number | null; radioKm: number } | null>;
  actualizarPerfil(idPropietario: string, cambios: { nombre: string; fotoUrl?: string | null }): Promise<{ id: string; nombre: string; fotoUrl: string | null }>;
  listarMascotasPublicas(): ReturnType<RepositorioPerfiles["listarMascotasPublicas"]>;
  destinatariosEnRadio(latitud: number, longitud: number, radioKm: number): Promise<string[]>;
}
export function crearModuloPerfiles(generarId: () => string, repo: RepositorioPerfiles = new RepositorioPerfilesMemoria(), procesados: RegistroProcesados = new RegistroProcesadosMemoria()): PerfilesFachada {
  const crear = new CrearPropietario(repo), asegurar = new AsegurarPropietario(repo), registrar = new RegistrarMascota(repo, generarId), fijar = new FijarUbicacionYRadio(repo), actualizarPerfil = new ActualizarPerfilPropietario(repo);
  const listarPropias = new ListarMascotasPropias(repo), consultarPropia = new ConsultarMascotaPropia(repo), actualizarPropia = new ActualizarMascotaPropia(repo);
  const operaciones: Omit<PerfilesFachada, "controlador" | "consumirUsuarioRegistrado"> = {
    crearPropietario: async (id, nombre) => { await crear.ejecutar(id, nombre); },
    asegurarPropietario: (id, nombre) => asegurar.ejecutar(id, nombre),
    registrarMascota: (p, n, e) => registrar.ejecutar(p, n, e),
    fijarUbicacionYRadio: (p, la, lo, r) => fijar.ejecutar(p, la, lo, r),
    obtenerMascota: async (id) => {
      const m = await repo.buscarMascota(id);
      return m ? { id: m.id, nombre: m.nombre, idPropietario: m.idPropietario, especie: m.especie } : null;
    },
    listarMascotasPropias: (idPropietario) => listarPropias.ejecutar(idPropietario),
    consultarMascotaPropia: (idPropietario, idMascota) => consultarPropia.ejecutar(idPropietario, idMascota),
    actualizarMascotaPropia: (idPropietario, idMascota, cambios) => actualizarPropia.ejecutar(idPropietario, idMascota, cambios),
    obtenerPerfil: async (idPropietario) => {
      const p = await repo.buscarPropietario(idPropietario);
      return p ? { id: p.id, nombre: p.nombre, fotoUrl: p.fotoUrl ?? null, latitud: p.latitud ?? null, longitud: p.longitud ?? null, radioKm: p.radio.km } : null;
    },
    actualizarPerfil: (idPropietario, cambios) => actualizarPerfil.ejecutar(idPropietario, cambios),
    listarMascotasPublicas: () => repo.listarMascotasPublicas(),
    destinatariosEnRadio: async (la, lo, r) => (await repo.propietariosCercanos(la, lo, r)).map((p) => p.id),
  };
  return {
    ...operaciones,
    controlador: new ControladorPerfiles(operaciones),
    async consumirUsuarioRegistrado(evento) {
      if (await procesados.yaProcesado("perfiles", evento.id)) return;
      const datos = evento.datos as { idUsuario?: unknown; nombre?: unknown; correo?: unknown };
      if (typeof datos.idUsuario !== "string") throw new Error("El evento UsuarioRegistrado no tiene idUsuario.");
      const nombre = typeof datos.nombre === "string" ? datos.nombre : typeof datos.correo === "string" ? datos.correo.split("@")[0]! : "Dueño";
      await asegurar.ejecutar(datos.idUsuario, nombre);
      await procesados.marcar("perfiles", evento.id);
    },
  };
}
