import type { Pool } from "pg";
import type { ContextoTx } from "../../../compartido/eventos/unidad-de-trabajo.ts";
import { Conversacion, Mensaje, codificarCursorMensajes } from "../dominio/mensaje.ts";
import type { ConversacionDto, CursorMensajes, MensajeDto } from "../dominio/mensaje.ts";
import type { ConversacionConUltimoMensaje, RepositorioMensajeria } from "../aplicacion/ports.ts";

interface FilaConversacion {
  id: string;
  participante_a: string;
  participante_b: string;
  creado_en: Date | string;
  actualizado_en: Date | string;
}
interface FilaMensaje {
  id: string;
  id_conversacion: string;
  id_remitente: string;
  contenido: string;
  creado_en: Date | string;
}
interface FilaConversacionListado extends FilaConversacion {
  id_participante: string;
  ultimo_id: string | null;
  ultimo_remitente: string | null;
  ultimo_contenido: string | null;
  ultimo_creado_en: Date | string | null;
}
const iso = (valor: Date | string): string => valor instanceof Date ? valor.toISOString() : new Date(valor).toISOString();
function conversacion(f: FilaConversacion): Conversacion {
  const datos: ConversacionDto = {
    id: f.id,
    participanteA: f.participante_a,
    participanteB: f.participante_b,
    creadoEn: iso(f.creado_en),
    actualizadoEn: iso(f.actualizado_en),
  };
  return Conversacion.restaurar(datos);
}
function mensaje(f: FilaMensaje): MensajeDto {
  return { id: f.id, idConversacion: f.id_conversacion, idRemitente: f.id_remitente, contenido: f.contenido, creadoEn: iso(f.creado_en) };
}

export class RepositorioMensajeriaPg implements RepositorioMensajeria {
  #pool: Pool;
  constructor(pool: Pool) { this.#pool = pool; }

  async crearOEncontrar(nueva: Conversacion, tx: ContextoTx): Promise<Conversacion> {
    if (!tx.consulta) throw new Error("RepositorioMensajeriaPg requiere una UnidadDeTrabajo PostgreSQL.");
    const r = await tx.consulta<FilaConversacion>(
      `INSERT INTO mensajeria.conversaciones (id, participante_a, participante_b, creado_en, actualizado_en)
       VALUES ($1, $2, $3, $4, $5)
       ON CONFLICT (participante_a, participante_b) DO UPDATE SET actualizado_en = mensajeria.conversaciones.actualizado_en
       RETURNING id, participante_a, participante_b, creado_en, actualizado_en`,
      [nueva.id, nueva.participanteA, nueva.participanteB, nueva.creadoEn, nueva.actualizadoEn],
    );
    return conversacion(r.rows[0]!);
  }

  async buscarParticipantes(idConversacion: string): Promise<{ participanteA: string; participanteB: string } | null> {
    const r = await this.#pool.query<Pick<FilaConversacion, "participante_a" | "participante_b">>(
      `SELECT participante_a, participante_b FROM mensajeria.conversaciones WHERE id = $1`,
      [idConversacion],
    );
    const fila = r.rows[0];
    return fila ? { participanteA: fila.participante_a, participanteB: fila.participante_b } : null;
  }

  async listarConversaciones(idUsuario: string): Promise<ConversacionConUltimoMensaje[]> {
    const r = await this.#pool.query<FilaConversacionListado>(
      `SELECT c.id, c.participante_a, c.participante_b, c.creado_en, c.actualizado_en,
              CASE WHEN c.participante_a = $1 THEN c.participante_b ELSE c.participante_a END AS id_participante,
              m.id AS ultimo_id, m.id_remitente AS ultimo_remitente, m.contenido AS ultimo_contenido, m.creado_en AS ultimo_creado_en
       FROM mensajeria.conversaciones c
       LEFT JOIN LATERAL (
         SELECT id, id_remitente, contenido, creado_en
         FROM mensajeria.mensajes
         WHERE id_conversacion = c.id
         ORDER BY creado_en DESC, id DESC
         LIMIT 1
       ) m ON TRUE
       WHERE c.participante_a = $1 OR c.participante_b = $1
       ORDER BY c.actualizado_en DESC, c.id DESC`,
      [idUsuario],
    );
    return r.rows.map((f) => ({
      conversacion: conversacion(f),
      participanteId: f.id_participante,
      ultimoMensaje: f.ultimo_id && f.ultimo_remitente && f.ultimo_contenido && f.ultimo_creado_en
        ? { id: f.ultimo_id, idConversacion: f.id, idRemitente: f.ultimo_remitente, contenido: f.ultimo_contenido, creadoEn: iso(f.ultimo_creado_en) }
        : null,
    }));
  }

  async guardarMensaje(nuevo: Mensaje, tx: ContextoTx): Promise<void> {
    if (!tx.consulta) throw new Error("RepositorioMensajeriaPg requiere una UnidadDeTrabajo PostgreSQL.");
    await tx.consulta(
      `INSERT INTO mensajeria.mensajes (id, id_conversacion, id_remitente, contenido, creado_en)
       VALUES ($1, $2, $3, $4, $5)`,
      [nuevo.id, nuevo.idConversacion, nuevo.idRemitente, nuevo.contenido, nuevo.creadoEn],
    );
    await tx.consulta(
      `UPDATE mensajeria.conversaciones SET actualizado_en = $2 WHERE id = $1`,
      [nuevo.idConversacion, nuevo.creadoEn],
    );
  }

  async listarMensajes(idConversacion: string, cursor: CursorMensajes | null, limite: number) {
    const r = await this.#pool.query<FilaMensaje>(
      `SELECT id, id_conversacion, id_remitente, contenido, creado_en
       FROM mensajeria.mensajes
       WHERE id_conversacion = $1
         AND ($2::timestamptz IS NULL OR (creado_en, id) < ($2::timestamptz, $3::text))
       ORDER BY creado_en DESC, id DESC
       LIMIT $4`,
      [idConversacion, cursor?.creadoEn ?? null, cursor?.id ?? null, limite + 1],
    );
    const filas = r.rows.slice(0, limite).map(mensaje);
    const hayMas = r.rows.length > limite;
    const ultimo = filas.at(-1);
    return {
      mensajes: filas,
      siguienteCursor: hayMas && ultimo ? codificarCursorMensajes({ creadoEn: ultimo.creadoEn, id: ultimo.id }) : null,
    };
  }
}
