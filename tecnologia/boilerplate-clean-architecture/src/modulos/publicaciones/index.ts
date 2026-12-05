import type { PerfilesFachada } from "../perfiles/index.ts";
import type { UnidadDeTrabajo } from "../../compartido/eventos/unidad-de-trabajo.ts";
import { PublicarEnPerfil, CambiarSeguimiento, ConsultarFeed, CrearUrlSubida } from "./aplicacion/casos-de-uso.ts";
import type { CacheFeed, RepositorioPublicaciones, AlmacenMedios, NotificadorCacheFeed } from "./aplicacion/ports.ts";
import { CacheFeedMemoria } from "./infraestructura/cache-feed-memoria.ts";
import { ControladorPublicaciones } from "./presentacion/controlador-publicaciones.ts";
import { NotificadorCacheFeedMemoria } from "./infraestructura/notificador-cache-feed-memoria.ts";

export interface PublicacionesFachada { controlador: ControladorPublicaciones; cache: CacheFeed; almacen: AlmacenMedios; }

export function crearModuloPublicaciones(o: {
  perfiles: PerfilesFachada; uow: UnidadDeTrabajo; generarId: () => string; ahora: () => string;
  repositorio: RepositorioPublicaciones; cache?: CacheFeed; almacen: AlmacenMedios; notificadorCache?: NotificadorCacheFeed;
}): PublicacionesFachada {
  const cache = o.cache ?? new CacheFeedMemoria();
  const notificador = o.notificadorCache ?? new NotificadorCacheFeedMemoria();
  const publicar = new PublicarEnPerfil(o.repositorio, o.perfiles, o.uow, cache, o.generarId, o.ahora, notificador);
  const seguimiento = new CambiarSeguimiento(o.repositorio, o.perfiles, o.uow, cache, notificador);
  const feed = new ConsultarFeed(o.repositorio, cache);
  const subida = new CrearUrlSubida(o.almacen);
  return { controlador: new ControladorPublicaciones(publicar, seguimiento, feed, subida), cache, almacen: o.almacen };
}
