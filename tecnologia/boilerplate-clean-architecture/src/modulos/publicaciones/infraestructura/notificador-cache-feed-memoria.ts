import type { NotificadorCacheFeed } from "../aplicacion/ports.ts";

/** En memoria la aplicación invalida su propia caché; no hay otras réplicas que notificar. */
export class NotificadorCacheFeedMemoria implements NotificadorCacheFeed {
  async notificar(): Promise<void> {}
}
