export interface ProblemaHttp {
  type: string;
  title: string;
  status: number;
  detail: string;
  instance?: string;
}

export class ErrorApi extends Error {
  readonly status: number;
  readonly title: string;
  readonly detail: string;

  constructor(status: number, title: string, detail: string) {
    super(detail || title);
    this.name = "ErrorApi";
    this.status = status;
    this.title = title;
    this.detail = detail;
  }
}

export interface Usuario {
  id: string;
  correo: string;
  rol: "usuario" | "moderador" | "administrador";
}

export interface PerfilPropietario {
  id: string;
  nombre: string;
  fotoUrl: string | null;
  latitud: number | null;
  longitud: number | null;
  radioKm: number;
}

export interface CuentaActual {
  id: string;
  correo: string;
  rol: Usuario["rol"];
}

export interface Tokens {
  accessToken: string;
  refreshToken: string;
}

export interface Mascota {
  id: string;
  nombre: string;
  especie: string;
}

export type EstadoAlerta = "perdida" | "avistada" | "encontrada";

export interface Alerta {
  id: string;
  estado: EstadoAlerta;
}

export interface EstadoPublicoAlerta {
  id: string;
  nombreMascota: string;
  estado: EstadoAlerta;
}

export interface EstadoSalud {
  estado: string;
  replicaId: string | null;
}

export interface MascotaPublica {
  id: string;
  nombre: string;
  especie: string;
  idPropietario: string;
  nombrePropietario: string;
  fotoPropietarioUrl?: string;
}

export interface PublicacionFeed {
  id: string;
  idMascota: string;
  idAutor: string;
  texto: string;
  medios: string[];
  creadoEn: string;
}

export interface PaginaFeed {
  publicaciones: PublicacionFeed[];
  siguienteCursor: string | null;
}

export interface Conversacion {
  id: string;
  participanteId: string;
  nombreParticipante: string;
  fotoParticipanteUrl: string | null;
  ultimoMensaje: Mensaje | null;
  actualizadoEn: string;
}

export interface Mensaje {
  id: string;
  idConversacion: string;
  idRemitente: string;
  contenido: string;
  creadoEn: string;
}

export interface PaginaMensajes {
  mensajes: Mensaje[];
  siguienteCursor: string | null;
}
