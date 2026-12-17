import pino from "pino";
import { leerConfiguracionRespaldo, verificarRpo } from "./servicio-respaldo.mjs";

const logger = pino();

try {
  const manifiesto = await verificarRpo(leerConfiguracionRespaldo());
  logger.info({ creadoEn: manifiesto.creadoEn, tamanoBytes: manifiesto.tamanoBytes }, "RPO del respaldo verificado.");
} catch (error) {
  logger.error({ err: error }, "No se pudo verificar el RPO del respaldo.");
  process.exitCode = 1;
}
