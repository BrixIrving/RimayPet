import type { Publicacion, CursorFeed } from "../dominio/publicacion.ts";
import type { ContextoTx } from "../../../compartido/eventos/unidad-de-trabajo.ts";

export interface PaginaFeed { publicaciones: Array<{ id: string; idMascota: string; idAutor: string; texto: string; medios: string[]; creadoEn: string }>; siguienteCursor: string | null; }
export interface RepositorioPublicaciones {
  guardar(publicacion: Publicacion, tx: ContextoTx): Promise<void>;
  seguir(idSeguidor: string, idMascota: string, tx: ContextoTx): Promise<void>;
  dejarDeSeguir(idSeguidor: string, idMascota: string, tx: ContextoTx): Promise<void>;
  seguimientosDe(idSeguidor: string): Promise<string[]>;
  feed(idSeguidor: string, cursor: CursorFeed | null, limite: number): Promise<PaginaFeed>;
}
export interface CacheFeed {
  obtener(clave: string): PaginaFeed | undefined;
  guardar(clave: string, pagina: PaginaFeed): void;
  invalidarTodo(): void;
  registrarConsulta(ms: number): void;
  metricas(): { aciertos: number; fallos: number; invalidaciones: number; consultas: number; duracionConsultaMs: number };
}
export interface NotificadorCacheFeed {
  notificar(tx: ContextoTx, idMascota: string): Promise<void>;
}
export interface AlmacenMedios {
  crearUrlSubida(tipo: string, tamanio: number): Promise<{ url: string; mediaUrl: string; headers?: Record<string, string>; expiraEnSegundos: number }>;
  guardarLocal?(clave: string, tipo: string, tamanio: number, vence: number, firma: string, contenido: Uint8Array): Promise<boolean>;
  leerLocal?(clave: string): Promise<{ tipo: string; contenido: Uint8Array } | null>;
}
