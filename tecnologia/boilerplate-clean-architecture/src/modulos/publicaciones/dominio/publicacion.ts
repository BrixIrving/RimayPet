export interface DatosPublicacion { id: string; idMascota: string; idAutor: string; texto: string; medios: string[]; creadoEn: string; }

export class Publicacion {
  readonly id: string;
  readonly idMascota: string;
  readonly idAutor: string;
  readonly texto: string;
  readonly medios: readonly string[];
  readonly creadoEn: string;
  private constructor(d: DatosPublicacion) {
    this.id = d.id; this.idMascota = d.idMascota; this.idAutor = d.idAutor;
    this.texto = d.texto; this.medios = Object.freeze([...d.medios]); this.creadoEn = d.creadoEn;
  }
  static crear(d: DatosPublicacion): Publicacion {
    if (!d.id || !d.idMascota || !d.idAutor) throw new Error("La publicación necesita identificadores.");
    if (!d.texto.trim() && d.medios.length === 0) throw new Error("La publicación necesita texto o medios.");
    if (d.texto.length > 5000 || d.medios.length > 10) throw new Error("La publicación supera los límites permitidos.");
    return new Publicacion(d);
  }
}

export interface CursorFeed { creadoEn: string; id: string; }

export function codificarCursor(cursor: CursorFeed): string {
  return Buffer.from(JSON.stringify(cursor), "utf8").toString("base64url");
}

export function decodificarCursor(valor: string): CursorFeed {
  try {
    const cursor = JSON.parse(Buffer.from(valor, "base64url").toString("utf8")) as Partial<CursorFeed>;
    if (typeof cursor.creadoEn !== "string" || !Number.isFinite(Date.parse(cursor.creadoEn)) || typeof cursor.id !== "string" || !cursor.id)
      throw new Error();
    return { creadoEn: cursor.creadoEn, id: cursor.id };
  } catch { throw new Error("El cursor de feed no es válido."); }
}
