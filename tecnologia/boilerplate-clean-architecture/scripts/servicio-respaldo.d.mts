import type { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";

export interface ConfiguracionRespaldo {
  modo: "oci" | "local";
  databaseUrl: string;
  directorio: string;
  intervaloHoras: number;
  reintentoMinutos: number;
  rpoHoras: number;
  retencionLocalDias: number;
  endpoint?: string;
  bucket?: string;
  region?: string;
  accessKeyId?: string;
  secretAccessKey?: string;
  prefijo?: string;
}

export interface ManifiestoRespaldo {
  version: 1;
  modo: "oci" | "local";
  creadoEn: string;
  tamanoBytes: number;
  archivo?: string;
  llave?: string;
}

interface ClienteS3DePrueba {
  send(comando: PutObjectCommand): Promise<Record<string, unknown>>;
  destroy?(): void;
}

interface LoggerRespaldo {
  info?: (...argumentos: unknown[]) => void;
  error?: (...argumentos: unknown[]) => void;
}

export function leerConfiguracionRespaldo(entorno?: Record<string, string | undefined>): ConfiguracionRespaldo;
export function crearRespaldo(
  configuracion: ConfiguracionRespaldo,
  dependencias?: {
    ahora?: () => Date;
    clienteS3?: ClienteS3DePrueba;
    ejecutarDump?: (databaseUrl: string, rutaArchivo: string) => Promise<void>;
    logger?: LoggerRespaldo;
  },
): Promise<ManifiestoRespaldo>;
export function verificarRpo(
  configuracion: ConfiguracionRespaldo,
  dependencias?: { ahora?: () => Date; clienteS3?: S3Client },
): Promise<ManifiestoRespaldo>;
