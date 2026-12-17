export interface ConversacionDto {
  id: string;
  participanteA: string;
  participanteB: string;
  creadoEn: string;
  actualizadoEn: string;
}

export interface MensajeDto {
  id: string;
  idConversacion: string;
  idRemitente: string;
  contenido: string;
  creadoEn: string;
}

export interface CursorMensajes {
  creadoEn: string;
  id: string;
}

export class Conversacion {
  readonly id: string;
  readonly participanteA: string;
  readonly participanteB: string;
  readonly creadoEn: string;
  readonly actualizadoEn: string;
  private constructor(datos: ConversacionDto) {
    this.id = datos.id;
    this.participanteA = datos.participanteA;
    this.participanteB = datos.participanteB;
    this.creadoEn = datos.creadoEn;
    this.actualizadoEn = datos.actualizadoEn;
  }
  static crear(participante1: string, participante2: string, ahora: string, id: string): Conversacion {
    const [participanteA, participanteB] = [participante1, participante2].sort();
    return new Conversacion({ id, participanteA, participanteB, creadoEn: ahora, actualizadoEn: ahora });
  }
  static restaurar(datos: ConversacionDto): Conversacion { return new Conversacion(datos); }
  conActualizacion(actualizadoEn: string): Conversacion {
    return new Conversacion({ id: this.id, participanteA: this.participanteA, participanteB: this.participanteB, creadoEn: this.creadoEn, actualizadoEn });
  }
}

export class Mensaje {
  readonly id: string;
  readonly idConversacion: string;
  readonly idRemitente: string;
  readonly contenido: string;
  readonly creadoEn: string;
  private constructor(datos: MensajeDto) {
    this.id = datos.id;
    this.idConversacion = datos.idConversacion;
    this.idRemitente = datos.idRemitente;
    this.contenido = datos.contenido;
    this.creadoEn = datos.creadoEn;
  }
  static crear(datos: MensajeDto): Mensaje {
    const contenido = datos.contenido.trim();
    if (!contenido || contenido.length > 2000) throw new Error("El mensaje debe tener entre 1 y 2000 caracteres.");
    return new Mensaje({ ...datos, contenido });
  }
  static restaurar(datos: MensajeDto): Mensaje { return new Mensaje(datos); }
  dto(): MensajeDto { return { id: this.id, idConversacion: this.idConversacion, idRemitente: this.idRemitente, contenido: this.contenido, creadoEn: this.creadoEn }; }
}

export function codificarCursorMensajes(cursor: CursorMensajes): string {
  return Buffer.from(JSON.stringify(cursor)).toString("base64url");
}

export function decodificarCursorMensajes(valor: string): CursorMensajes {
  try {
    const cursor = JSON.parse(Buffer.from(valor, "base64url").toString("utf8")) as Partial<CursorMensajes>;
    if (typeof cursor.creadoEn !== "string" || !Number.isFinite(Date.parse(cursor.creadoEn)) || typeof cursor.id !== "string" || !cursor.id)
      throw new Error();
    return { creadoEn: cursor.creadoEn, id: cursor.id };
  } catch {
    throw new Error("El cursor de mensajes no es válido.");
  }
}
