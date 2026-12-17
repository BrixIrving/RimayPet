import type { PerfilesFachada } from "../perfiles/index.ts";
import type { UnidadDeTrabajo } from "../../compartido/eventos/unidad-de-trabajo.ts";
import { EnviarMensaje, IniciarConversacion, ListarConversaciones, ListarMensajes } from "./aplicacion/casos-de-uso.ts";
import type { NotificadorMensajes, RepositorioMensajeria } from "./aplicacion/ports.ts";
import { RepositorioMensajeriaMemoria } from "./infraestructura/repositorio-mensajeria-memoria.ts";
import { NotificadorMensajesMemoria } from "./infraestructura/notificador-mensajes-memoria.ts";
import { RegistroConexionesMensajeria } from "./infraestructura/registro-conexiones.ts";
import type { ReceptorMensaje } from "./infraestructura/registro-conexiones.ts";
import type { MensajeDto } from "./dominio/mensaje.ts";
import { ControladorMensajeria } from "./presentacion/controlador-mensajeria.ts";

export interface MensajeriaFachada {
  controlador: ControladorMensajeria;
  suscribir(idUsuario: string, receptor: ReceptorMensaje): () => void;
  publicar(idUsuario: string, mensaje: MensajeDto): void;
}

export function crearModuloMensajeria(o: {
  perfiles: PerfilesFachada;
  uow: UnidadDeTrabajo;
  generarId: () => string;
  ahora: () => string;
  repositorio?: RepositorioMensajeria;
  notificador?: NotificadorMensajes;
}): MensajeriaFachada {
  const conexiones = new RegistroConexionesMensajeria();
  const repo = o.repositorio ?? new RepositorioMensajeriaMemoria();
  const notificador = o.notificador ?? new NotificadorMensajesMemoria(conexiones);
  const iniciar = new IniciarConversacion(repo, o.perfiles, o.uow, o.ahora, o.generarId);
  const conversaciones = new ListarConversaciones(repo, o.perfiles);
  const mensajes = new ListarMensajes(repo);
  const enviar = new EnviarMensaje(repo, o.uow, notificador, o.ahora, o.generarId);
  return {
    controlador: new ControladorMensajeria(iniciar, conversaciones, mensajes, enviar),
    suscribir: (idUsuario, receptor) => conexiones.suscribir(idUsuario, receptor),
    publicar: (idUsuario, mensaje) => conexiones.publicar(idUsuario, mensaje),
  };
}
