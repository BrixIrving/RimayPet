import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Link, useLocation } from "react-router-dom";
import { ErrorApi } from "../api/tipos";
import type { Alerta } from "../api/tipos";
import { usarSesion } from "../sesion/SesionContexto";

export function PaginaReportar() {
  const { cliente, mascotas, cargarMascotas } = usarSesion();
  const ubicacion = useLocation();
  const inicialId = (ubicacion.state as { idMascota?: string } | null)?.idMascota ?? mascotas[0]?.id ?? "";

  useEffect(() => {
    if (mascotas.length === 0) {
      void cargarMascotas().catch(() => {
        // Permite ingresar el ID manualmente si falla la carga.
      });
    }
  }, [mascotas.length, cargarMascotas]);

  const [idMascota, setIdMascota] = useState(inicialId);
  const [descripcion, setDescripcion] = useState("");
  const [latitud, setLatitud] = useState("-13.1588");
  const [longitud, setLongitud] = useState("-74.2232");
  const [radioKm, setRadioKm] = useState("5");
  const [error, setError] = useState<string | null>(null);
  const [alertaCreada, setAlertaCreada] = useState<Alerta | null>(null);
  const [enviando, setEnviando] = useState(false);

  function usarMiUbicacion() {
    setError(null);
    if (!navigator.geolocation) {
      setError("Tu navegador no admite geolocalización.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitud(pos.coords.latitude.toFixed(4));
        setLongitud(pos.coords.longitude.toFixed(4));
      },
      () => {
        setError("No se pudo obtener tu ubicación actual.");
      },
    );
  }

  async function manejarEnvio(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setAlertaCreada(null);

    if (!idMascota.trim()) {
      setError("Selecciona o ingresa el ID de la mascota perdida.");
      return;
    }

    const lat = Number(latitud);
    const lon = Number(longitud);
    const radio = Number(radioKm);

    if (Number.isNaN(lat) || lat < -90 || lat > 90 || Number.isNaN(lon) || lon < -180 || lon > 180) {
      setError("Las coordenadas ingresadas no son válidas.");
      return;
    }
    if (Number.isNaN(radio) || radio < 0.5 || radio > 20) {
      setError("El radio de búsqueda debe estar entre 0,5 y 20 km.");
      return;
    }

    setEnviando(true);
    try {
      const claveIdempotencia =
        typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random()}`;
      const alerta = await cliente.reportarAlerta(
        {
          idMascota: idMascota.trim(),
          descripcion: descripcion.trim() || undefined,
          latitud: lat,
          longitud: lon,
          radioKm: radio,
        },
        claveIdempotencia,
      );
      setAlertaCreada(alerta);
    } catch (err) {
      if (err instanceof ErrorApi) {
        if (err.status === 403) {
          setError("No tienes permiso para reportar esta mascota.");
        } else if (err.status === 422) {
          setError("Datos no válidos para el reporte. Revisa el radio (0,5 a 20 km) y las coordenadas.");
        } else {
          setError(err.detail);
        }
      } else {
        setError("No se pudo enviar el reporte.");
      }
    } finally {
      setEnviando(false);
    }
  }

  return (
    <section className="tarjeta" aria-labelledby="titulo-reportar">
      <h1 id="titulo-reportar">Reportar mascota perdida</h1>
      {error && (
        <div role="alert" className="aviso aviso-error">
          {error}
        </div>
      )}
      {alertaCreada && (
        <div role="status" className="aviso aviso-exito">
          <p style={{ marginTop: 0 }}>
            ¡Alerta publicada! Estado actual: <strong>{alertaCreada.estado}</strong>.
          </p>
          <p style={{ marginBottom: "0.75rem" }}>
            Enlace público: <Link to={`/alerta/${alertaCreada.id}`}>/alerta/{alertaCreada.id}</Link>
          </p>
          <Link to={`/alerta/${alertaCreada.id}`} className="boton boton-primario">
            Ver estado público
          </Link>
        </div>
      )}

      <form onSubmit={(e) => void manejarEnvio(e)} noValidate>
        {mascotas.length > 0 ? (
          <div className="campo">
            <label htmlFor="reporte-mascota-select">Mascota</label>
            <select
              id="reporte-mascota-select"
              value={idMascota}
              onChange={(e) => setIdMascota(e.target.value)}
            >
              <option value="">Selecciona una mascota</option>
              {mascotas.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.nombre} ({m.especie})
                </option>
              ))}
            </select>
          </div>
        ) : (
          <div className="campo">
            <label htmlFor="reporte-mascota-id">ID de la mascota (UUID)</label>
            <input
              id="reporte-mascota-id"
              type="text"
              required
              value={idMascota}
              onChange={(e) => setIdMascota(e.target.value)}
              placeholder="UUID de tu mascota"
            />
          </div>
        )}

        <div className="campo">
          <label htmlFor="reporte-descripcion">Descripción (opcional)</label>
          <textarea
            id="reporte-descripcion"
            rows={3}
            value={descripcion}
            onChange={(e) => setDescripcion(e.target.value)}
            placeholder="Color de collar, señas particulares..."
          />
        </div>

        <div className="fila-doble">
          <div className="campo">
            <label htmlFor="reporte-latitud">Latitud</label>
            <input
              id="reporte-latitud"
              type="number"
              step="0.0001"
              value={latitud}
              onChange={(e) => setLatitud(e.target.value)}
            />
          </div>
          <div className="campo">
            <label htmlFor="reporte-longitud">Longitud</label>
            <input
              id="reporte-longitud"
              type="number"
              step="0.0001"
              value={longitud}
              onChange={(e) => setLongitud(e.target.value)}
            />
          </div>
        </div>

        <div className="campo">
          <label htmlFor="reporte-radio">Radio de búsqueda (km, entre 0,5 y 20)</label>
          <input
            id="reporte-radio"
            type="number"
            step="0.5"
            min="0.5"
            max="20"
            value={radioKm}
            onChange={(e) => setRadioKm(e.target.value)}
          />
        </div>

        <div className="acciones">
          <button type="button" className="boton boton-secundario" onClick={usarMiUbicacion}>
            Usar mi ubicación
          </button>
          <button type="submit" className="boton boton-primario" disabled={enviando}>
            {enviando ? "Publicando alerta..." : "Publicar alerta"}
          </button>
        </div>
      </form>
    </section>
  );
}
