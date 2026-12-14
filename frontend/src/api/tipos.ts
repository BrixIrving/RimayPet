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
