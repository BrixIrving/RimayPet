export interface EventoDominio {
  id: string;
  tipo: string;
  datos: Record<string, unknown>;
  ocurrioEn: string;
  idCorrelacion?: string;
}
export function crearEvento(tipo: string, datos: Record<string, unknown>, id: string, ocurrioEn: string): EventoDominio {
  return { id, tipo, datos, ocurrioEn, idCorrelacion: id };
}
