import pino from "pino";
import { ejecutarServicioRespaldo, leerConfiguracionRespaldo } from "./servicio-respaldo.mjs";

const logger = pino();

try {
  await ejecutarServicioRespaldo(leerConfiguracionRespaldo(), logger);
} catch (error) {
  logger.fatal({ err: error }, "No se pudo iniciar el servicio de respaldos.");
  process.exitCode = 1;
}
