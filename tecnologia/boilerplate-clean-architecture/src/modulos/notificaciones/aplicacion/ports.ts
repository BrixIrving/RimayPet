export interface SuscripcionPushDto {
  endpoint: string;
  keys: { p256dh: string; auth: string };
}

export interface RepositorioSuscripcionesPush {
  guardar(idUsuario: string, suscripcion: SuscripcionPushDto): Promise<void>;
  listar(idUsuario: string): Promise<SuscripcionPushDto[]>;
  eliminar(endpoint: string): Promise<void>;
}
