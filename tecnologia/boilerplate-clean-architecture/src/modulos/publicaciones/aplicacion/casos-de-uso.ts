import { Publicacion, decodificarCursor } from "../dominio/publicacion.ts";
import type { CacheFeed, NotificadorCacheFeed, RepositorioPublicaciones } from "./ports.ts";
import type { AlmacenMedios } from "./ports.ts";
import type { PerfilesFachada } from "../../perfiles/index.ts";
import type { UnidadDeTrabajo } from "../../../compartido/eventos/unidad-de-trabajo.ts";
import { crearEvento } from "../../../compartido/eventos/evento.ts";

export class PublicarEnPerfil {
  #repo: RepositorioPublicaciones; #perfiles: PerfilesFachada; #uow: UnidadDeTrabajo; #cache: CacheFeed;
  #id: () => string; #ahora: () => string; #notificador: NotificadorCacheFeed;
  constructor(repo: RepositorioPublicaciones, perfiles: PerfilesFachada, uow: UnidadDeTrabajo, cache: CacheFeed, id: () => string, ahora: () => string, notificador: NotificadorCacheFeed) {
    this.#repo = repo; this.#perfiles = perfiles; this.#uow = uow; this.#cache = cache; this.#id = id; this.#ahora = ahora; this.#notificador = notificador;
  }
  async ejecutar(dto: { idAutor: string; idMascota: string; texto: string; medios: string[] }) {
    const mascota = await this.#perfiles.obtenerMascota(dto.idMascota);
    if (!mascota || mascota.idPropietario !== dto.idAutor) throw new Error("La mascota no pertenece al usuario.");
    const publicacion = Publicacion.crear({ ...dto, id: this.#id(), creadoEn: this.#ahora() });
    await this.#uow.ejecutar(async (tx) => {
      await this.#repo.guardar(publicacion, tx);
      tx.publicar(crearEvento("PublicacionCreada", { idPublicacion: publicacion.id, idMascota: publicacion.idMascota, idAutor: publicacion.idAutor }, this.#id(), this.#ahora()));
      await this.#notificador.notificar(tx, publicacion.idMascota);
    });
    this.#cache.invalidarTodo();
    return { id: publicacion.id, idMascota: publicacion.idMascota, texto: publicacion.texto, medios: [...publicacion.medios], creadoEn: publicacion.creadoEn };
  }
}

export class CambiarSeguimiento {
  #repo: RepositorioPublicaciones; #perfiles: PerfilesFachada; #uow: UnidadDeTrabajo; #cache: CacheFeed; #notificador: NotificadorCacheFeed;
  constructor(repo: RepositorioPublicaciones, perfiles: PerfilesFachada, uow: UnidadDeTrabajo, cache: CacheFeed, notificador: NotificadorCacheFeed) { this.#repo = repo; this.#perfiles = perfiles; this.#uow = uow; this.#cache = cache; this.#notificador = notificador; }
  async seguir(idSeguidor: string, idMascota: string): Promise<void> {
    if (!await this.#perfiles.obtenerMascota(idMascota)) throw new Error("La mascota no existe.");
    await this.#uow.ejecutar(async (tx) => {
      await this.#repo.seguir(idSeguidor, idMascota, tx);
      await this.#notificador.notificar(tx, idMascota);
    });
    this.#cache.invalidarTodo();
  }
  async dejar(idSeguidor: string, idMascota: string): Promise<void> {
    await this.#uow.ejecutar(async (tx) => {
      await this.#repo.dejarDeSeguir(idSeguidor, idMascota, tx);
      await this.#notificador.notificar(tx, idMascota);
    });
    this.#cache.invalidarTodo();
  }
  listar(idSeguidor: string): Promise<string[]> { return this.#repo.seguimientosDe(idSeguidor); }
}

export class ConsultarFeed {
  #repo: RepositorioPublicaciones; #cache: CacheFeed;
  constructor(repo: RepositorioPublicaciones, cache: CacheFeed) { this.#repo = repo; this.#cache = cache; }
  async ejecutar(idSeguidor: string, cursorTexto: string | undefined, limite = 20) {
    const cursor = cursorTexto ? decodificarCursor(cursorTexto) : null;
    const clave = `${idSeguidor}:${cursorTexto ?? "inicio"}:${limite}`;
    const cache = this.#cache.obtener(clave);
    if (cache) return cache;
    const inicio = Date.now();
    try {
      const pagina = await this.#repo.feed(idSeguidor, cursor, limite);
      this.#cache.guardar(clave, pagina);
      return pagina;
    } finally { this.#cache.registrarConsulta(Date.now() - inicio); }
  }
}

export class CrearUrlSubida {
  #almacen: AlmacenMedios;
  constructor(almacen: AlmacenMedios) { this.#almacen = almacen; }
  ejecutar(tipo: string, tamanio: number) { return this.#almacen.crearUrlSubida(tipo, tamanio); }
}
