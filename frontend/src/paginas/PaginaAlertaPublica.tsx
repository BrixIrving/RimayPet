import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { ErrorApi } from "../api/tipos";
import type { EstadoAlerta, EstadoPublicoAlerta } from "../api/tipos";
import { usarSesion } from "../sesion/SesionContexto";

export function PaginaAlertaPublica() {
  const { id } = useParams<{ id: string }>();
  const { autenticado, cliente } = usarSesion();

  const [alerta, setAlerta] = useState<EstadoPublicoAlerta | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [avisoCompartir, setAvisoCompartir] = useState<string | null>(null);
  const [actualizando, setActualizando] = useState(false);

  useEffect(() => {
    let activo = true;
    async function cargar() {
      if (!id) return;
      setCargando(true);
      setError(null);
      try {
        const datos = await cliente.consultarEstadoAlerta(id);
        if (activo) setAlerta(datos);
      } catch (err) {
        if (activo) {
          setError(err instanceof ErrorApi && err.status === 404 ? "No se encontró esta alerta." : "No se pudo consultar la alerta.");
        }
      } finally {
        if (activo) setCargando(false);
      }
    }
    void cargar();
    return () => {
      activo = false;
    };
  }, [id, cliente]);

  async function compartir() {
    setAvisoCompartir(null);
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({
          title: `Alerta de ${alerta?.nombreMascota ?? "mascota"}`,
          url,
        });
        return;
      }
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(url);
        setAvisoCompartir("Enlace copiado al portapapeles.");
        return;
      }
      setAvisoCompartir(`Copia este enlace: ${url}`);
    } catch {
      setAvisoCompartir("No se pudo compartir el enlace.");
    }
  }

  async function cambiarEstado(nuevoEstado: Exclude<EstadoAlerta, "perdida">) {
    if (!id) return;
    setError(null);
    setActualizando(true);
    try {
      const actualizada = await cliente.actualizarEstadoAlerta(id, nuevoEstado);
      setAlerta((prev) => (prev ? { ...prev, estado: actualizada.estado } : prev));
    } catch (err) {
      if (err instanceof ErrorApi) {
        setError(err.status === 403 ? "Solo el propietario de la mascota puede cambiar el estado." : err.detail);
      } else {
        setError("No se pudo actualizar el estado.");
      }
    } finally {
      setActualizando(false);
    }
  }

  if (cargando) {
    return (
      <section className="tarjeta">
        <p>Cargando estado de la alerta...</p>
      </section>
    );
  }

  if (error && !alerta) {
    return (
      <section className="tarjeta">
        <h1>Alerta no disponible</h1>
        <div role="alert" className="aviso aviso-error">
          {error}
        </div>
      </section>
    );
  }

  if (!alerta) return null;

  return (
    <section className="tarjeta" aria-labelledby="titulo-alerta-publica">
      <h1 id="titulo-alerta-publica">Alerta: {alerta.nombreMascota}</h1>
      <p>
        Estado actual:{" "}
        <span className={`etiqueta-estado estado-${alerta.estado}`}>{alerta.estado}</span>
      </p>

      {error && (
        <div role="alert" className="aviso aviso-error">
          {error}
        </div>
      )}
      {avisoCompartir && (
        <div role="status" className="aviso aviso-exito">
          {avisoCompartir}
        </div>
      )}

      <div className="acciones">
        <button type="button" className="boton boton-secundario" onClick={() => void compartir()}>
          Compartir enlace
        </button>

        {autenticado && alerta.estado !== "encontrada" && (
          <>
            {alerta.estado !== "avistada" && (
              <button
                type="button"
                className="boton boton-primario"
                disabled={actualizando}
                onClick={() => void cambiarEstado("avistada")}
              >
                Marcar como avistada
              </button>
            )}
            <button
              type="button"
              className="boton boton-primario"
              disabled={actualizando}
              onClick={() => void cambiarEstado("encontrada")}
            >
              Marcar como encontrada
            </button>
          </>
        )}
      </div>
    </section>
  );
}
