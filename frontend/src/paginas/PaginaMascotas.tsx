import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";
import { ErrorApi } from "../api/tipos";
import { usarSesion } from "../sesion/SesionContexto";

export function PaginaMascotas() {
  const { cliente, mascotas, cargarMascotas, agregarMascotaLocal } = usarSesion();

  useEffect(() => {
    void cargarMascotas().catch(() => {
      // Mantiene las mascotas en caché de sesión si falla la carga inicial.
    });
  }, [cargarMascotas]);

  const [nombre, setNombre] = useState("");
  const [especie, setEspecie] = useState("perro");
  const [idConsulta, setIdConsulta] = useState("");
  const [errorMascota, setErrorMascota] = useState<string | null>(null);
  const [exitoMascota, setExitoMascota] = useState<string | null>(null);
  const [guardandoMascota, setGuardandoMascota] = useState(false);

  const [latitud, setLatitud] = useState("-13.1588");
  const [longitud, setLongitud] = useState("-74.2232");
  const [radioKm, setRadioKm] = useState("5");
  const [errorUbicacion, setErrorUbicacion] = useState<string | null>(null);
  const [exitoUbicacion, setExitoUbicacion] = useState<string | null>(null);
  const [guardandoUbicacion, setGuardandoUbicacion] = useState(false);

  async function manejarCrearMascota(e: FormEvent) {
    e.preventDefault();
    setErrorMascota(null);
    setExitoMascota(null);
    if (!nombre.trim() || !especie.trim()) {
      setErrorMascota("Ingresa el nombre y la especie de tu mascota.");
      return;
    }

    setGuardandoMascota(true);
    try {
      const { id } = await cliente.crearMascota(nombre.trim(), especie.trim());
      agregarMascotaLocal({ id, nombre: nombre.trim(), especie: especie.trim() });
      setNombre("");
      setExitoMascota(`Mascota registrada correctamente (ID: ${id}).`);
    } catch (err) {
      if (err instanceof ErrorApi) {
        setErrorMascota(err.detail);
      } else {
        setErrorMascota("No se pudo registrar la mascota.");
      }
    } finally {
      setGuardandoMascota(false);
    }
  }

  async function manejarBuscarPorId(e: FormEvent) {
    e.preventDefault();
    setErrorMascota(null);
    setExitoMascota(null);
    if (!idConsulta.trim()) return;

    try {
      const mascota = await cliente.obtenerMascota(idConsulta.trim());
      agregarMascotaLocal(mascota);
      setIdConsulta("");
      setExitoMascota(`Mascota «${mascota.nombre}» agregada a la lista.`);
    } catch (err) {
      if (err instanceof ErrorApi) {
        setErrorMascota(err.status === 404 ? "No se encontró esa mascota." : err.detail);
      } else {
        setErrorMascota("No se pudo consultar la mascota.");
      }
    }
  }

  function usarMiUbicacion() {
    setErrorUbicacion(null);
    if (!navigator.geolocation) {
      setErrorUbicacion("Tu navegador no admite geolocalización.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitud(pos.coords.latitude.toFixed(3));
        setLongitud(pos.coords.longitude.toFixed(3));
      },
      () => {
        setErrorUbicacion("No se pudo obtener tu ubicación actual. Ingresa las coordenadas manualmente.");
      },
    );
  }

  async function manejarGuardarUbicacion(e: FormEvent) {
    e.preventDefault();
    setErrorUbicacion(null);
    setExitoUbicacion(null);

    const lat = Number(latitud);
    const lon = Number(longitud);
    const radio = Number(radioKm);

    if (Number.isNaN(lat) || lat < -90 || lat > 90 || Number.isNaN(lon) || lon < -180 || lon > 180) {
      setErrorUbicacion("Ingresa coordenadas válidas (latitud entre -90 y 90, longitud entre -180 y 180).");
      return;
    }
    if (Number.isNaN(radio) || radio < 0.5 || radio > 20) {
      setErrorUbicacion("El radio de alerta debe estar entre 0,5 y 20 km.");
      return;
    }

    setGuardandoUbicacion(true);
    try {
      await cliente.actualizarUbicacion(lat, lon, radio);
      setExitoUbicacion("Ubicación aproximada y radio de alerta guardados.");
    } catch (err) {
      if (err instanceof ErrorApi) {
        setErrorUbicacion(err.status === 422 ? "Ubicación o radio fuera de rango (0,5 a 20 km)." : err.detail);
      } else {
        setErrorUbicacion("No se pudo guardar la ubicación.");
      }
    } finally {
      setGuardandoUbicacion(false);
    }
  }

  return (
    <>
      <section className="tarjeta" aria-labelledby="titulo-mascotas">
        <h1 id="titulo-mascotas">Mis mascotas</h1>
        {errorMascota && (
          <div role="alert" className="aviso aviso-error">
            {errorMascota}
          </div>
        )}
        {exitoMascota && (
          <div role="status" className="aviso aviso-exito">
            {exitoMascota}
          </div>
        )}

        <form onSubmit={(e) => void manejarCrearMascota(e)} noValidate>
          <div className="fila-doble">
            <div className="campo">
              <label htmlFor="mascota-nombre">Nombre de la mascota</label>
              <input
                id="mascota-nombre"
                type="text"
                required
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                placeholder="Canela"
              />
            </div>
            <div className="campo">
              <label htmlFor="mascota-especie">Especie</label>
              <input
                id="mascota-especie"
                type="text"
                required
                value={especie}
                onChange={(e) => setEspecie(e.target.value)}
                placeholder="perro"
              />
            </div>
          </div>
          <button type="submit" className="boton boton-primario" disabled={guardandoMascota}>
            {guardandoMascota ? "Guardando..." : "Registrar mascota"}
          </button>
        </form>

        <hr style={{ margin: "1.25rem 0", borderColor: "var(--borde)", borderStyle: "solid", borderWidth: "1px 0 0" }} />

        <h2>Mascotas en esta sesión</h2>
        {mascotas.length === 0 ? (
          <p className="texto-ayuda">
            Aún no registraste mascotas en esta sesión. Registra una arriba o consulta una existente por su ID.
          </p>
        ) : (
          <ul className="lista-mascotas">
            {mascotas.map((m) => (
              <li key={m.id} className="item-mascota">
                <div>
                  <strong>{m.nombre}</strong> ({m.especie})
                  <div className="texto-ayuda">ID: {m.id}</div>
                </div>
                <Link to="/reportar" state={{ idMascota: m.id }} className="boton boton-secundario">
                  Reportar
                </Link>
              </li>
            ))}
          </ul>
        )}

        <form onSubmit={(e) => void manejarBuscarPorId(e)} style={{ marginTop: "1rem" }}>
          <div className="campo">
            <label htmlFor="buscar-mascota-id">Cargar mascota existente por ID (UUID)</label>
            <div className="acciones">
              <input
                id="buscar-mascota-id"
                type="text"
                value={idConsulta}
                onChange={(e) => setIdConsulta(e.target.value)}
                placeholder="Pega el UUID de tu mascota"
                style={{ flex: 1 }}
              />
              <button type="submit" className="boton boton-secundario">
                Consultar
              </button>
            </div>
          </div>
        </form>
      </section>

      <section className="tarjeta" aria-labelledby="titulo-ubicacion">
        <h2 id="titulo-ubicacion">Ubicación aproximada y radio de alerta</h2>
        <p className="texto-ayuda">Se guarda redondeada a 3 decimales para recibir avisos dentro de tu radio.</p>
        {errorUbicacion && (
          <div role="alert" className="aviso aviso-error">
            {errorUbicacion}
          </div>
        )}
        {exitoUbicacion && (
          <div role="status" className="aviso aviso-exito">
            {exitoUbicacion}
          </div>
        )}

        <form onSubmit={(e) => void manejarGuardarUbicacion(e)} noValidate>
          <div className="fila-doble">
            <div className="campo">
              <label htmlFor="ubicacion-latitud">Latitud</label>
              <input
                id="ubicacion-latitud"
                type="number"
                step="0.001"
                value={latitud}
                onChange={(e) => setLatitud(e.target.value)}
              />
            </div>
            <div className="campo">
              <label htmlFor="ubicacion-longitud">Longitud</label>
              <input
                id="ubicacion-longitud"
                type="number"
                step="0.001"
                value={longitud}
                onChange={(e) => setLongitud(e.target.value)}
              />
            </div>
          </div>
          <div className="campo">
            <label htmlFor="ubicacion-radio">Radio de alerta (km, entre 0,5 y 20)</label>
            <input
              id="ubicacion-radio"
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
            <button type="submit" className="boton boton-primario" disabled={guardandoUbicacion}>
              {guardandoUbicacion ? "Guardando..." : "Guardar ubicación"}
            </button>
          </div>
        </form>
      </section>
    </>
  );
}
