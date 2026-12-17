import { useEffect, useRef, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { ErrorApi } from "../api/tipos";
import { AvatarUsuario } from "../componentes/AvatarUsuario";
import { usarSesion } from "../sesion/SesionContexto";

const TIPOS_FOTO = new Set(["image/jpeg", "image/png", "image/webp"]);
const TAMANO_MAXIMO_FOTO = 5 * 1024 * 1024;

export function PaginaPerfil() {
  const { cuenta, perfil, cliente, cargarPerfil, actualizarCorreoLocal } = usarSesion();
  const navegar = useNavigate();
  const inputFoto = useRef<HTMLInputElement>(null);
  const [nombre, setNombre] = useState("");
  const [fotoUrl, setFotoUrl] = useState<string | null>(null);
  const [latitud, setLatitud] = useState("");
  const [longitud, setLongitud] = useState("");
  const [radioKm, setRadioKm] = useState("5");
  const [correoNuevo, setCorreoNuevo] = useState("");
  const [contrasenaCorreo, setContrasenaCorreo] = useState("");
  const [contrasenaActual, setContrasenaActual] = useState("");
  const [contrasenaNueva, setContrasenaNueva] = useState("");
  const [confirmacionContrasena, setConfirmacionContrasena] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [exito, setExito] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);

  useEffect(() => {
    if (!cuenta || !perfil) {
      void cargarPerfil().catch((err: unknown) => {
        setError(err instanceof ErrorApi ? err.detail : "No se pudieron cargar los datos de tu perfil.");
      });
    }
  }, [cuenta, perfil, cargarPerfil]);

  useEffect(() => {
    if (!perfil) return;
    setNombre(perfil.nombre);
    setFotoUrl(perfil.fotoUrl);
    setLatitud(perfil.latitud?.toString() ?? "");
    setLongitud(perfil.longitud?.toString() ?? "");
    setRadioKm(String(perfil.radioKm));
  }, [perfil]);

  function iniciarAccion(nombreAccion: string) {
    setError(null);
    setExito(null);
    setOcupado(nombreAccion);
  }

  async function manejarGuardarPerfil(e: FormEvent) {
    e.preventDefault();
    iniciarAccion("perfil");
    try {
      await cliente.actualizarPerfilPropietario({ nombre: nombre.trim(), fotoUrl });
      await cargarPerfil();
      setExito("Tu perfil se actualizó.");
    } catch (err) {
      setError(err instanceof ErrorApi ? err.detail : "No se pudo actualizar tu perfil.");
    } finally {
      setOcupado(null);
    }
  }

  async function manejarFoto(e: ChangeEvent<HTMLInputElement>) {
    const archivo = e.target.files?.[0];
    e.target.value = "";
    if (!archivo) return;
    if (!TIPOS_FOTO.has(archivo.type) || archivo.size > TAMANO_MAXIMO_FOTO) {
      setError("Elige una imagen JPG, PNG o WebP de hasta 5 MB.");
      return;
    }
    iniciarAccion("foto");
    try {
      setFotoUrl(await cliente.subirImagen(archivo));
      setExito("Foto cargada. Guarda los cambios del perfil para aplicarla.");
    } catch (err) {
      setError(err instanceof ErrorApi ? err.detail : err instanceof Error ? err.message : "No se pudo cargar la foto.");
    } finally {
      setOcupado(null);
    }
  }

  async function manejarGuardarUbicacion(e: FormEvent) {
    e.preventDefault();
    const lat = Number(latitud);
    const lon = Number(longitud);
    const radio = Number(radioKm);
    if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lon) || lon < -180 || lon > 180) {
      setError("Ingresa una ubicación válida o usa el botón de geolocalización.");
      return;
    }
    if (!Number.isFinite(radio) || radio < 0.5 || radio > 20) {
      setError("El radio debe estar entre 0,5 y 20 km.");
      return;
    }
    iniciarAccion("ubicacion");
    try {
      await cliente.actualizarUbicacion(lat, lon, radio);
      await cargarPerfil();
      setExito("Ubicación aproximada y radio de alertas actualizados.");
    } catch (err) {
      setError(err instanceof ErrorApi ? err.detail : "No se pudo guardar la ubicación.");
    } finally {
      setOcupado(null);
    }
  }

  function usarMiUbicacion() {
    setError(null);
    if (!navigator.geolocation) {
      setError("Este navegador no permite obtener la ubicación.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLatitud(coords.latitude.toFixed(3));
        setLongitud(coords.longitude.toFixed(3));
      },
      () => setError("No se obtuvo la ubicación. Puedes ingresar las coordenadas manualmente."),
      { enableHighAccuracy: false, timeout: 10_000 },
    );
  }

  async function manejarCambiarCorreo(e: FormEvent) {
    e.preventDefault();
    iniciarAccion("correo");
    try {
      const actualizada = await cliente.actualizarCorreo(correoNuevo.trim(), contrasenaCorreo);
      actualizarCorreoLocal(actualizada.correo);
      setCorreoNuevo("");
      setContrasenaCorreo("");
      setExito("Correo actualizado. Úsalo la próxima vez que inicies sesión.");
    } catch (err) {
      setError(err instanceof ErrorApi ? err.detail : "No se pudo cambiar el correo.");
    } finally {
      setOcupado(null);
    }
  }

  async function manejarCambiarContrasena(e: FormEvent) {
    e.preventDefault();
    if (contrasenaNueva !== confirmacionContrasena) {
      setError("La confirmación no coincide con la nueva contraseña.");
      return;
    }
    iniciarAccion("contrasena");
    try {
      await cliente.actualizarContrasena(contrasenaActual, contrasenaNueva);
      navegar("/login", { replace: true, state: { mensaje: "Contraseña actualizada. Inicia sesión con tu nueva contraseña." } });
    } catch (err) {
      setError(err instanceof ErrorApi ? err.detail : "No se pudo cambiar la contraseña.");
      setOcupado(null);
    }
  }

  return (
    <div className="pagina-perfil">
      <header className="encabezado-pagina">
        <p className="sobretitulo">TU ESPACIO</p>
        <h1>Perfil y cuenta</h1>
        <p>Administra cómo te ve la comunidad y cómo recibes alertas.</p>
      </header>
      {error && <div role="alert" className="aviso aviso-error">{error}</div>}
      {exito && <div role="status" className="aviso aviso-exito">{exito}</div>}

      <section className="tarjeta perfil-resumen">
        <AvatarUsuario nombre={nombre || cuenta?.correo || "RimayPet"} fotoUrl={fotoUrl} tamano="grande" />
        <div className="perfil-resumen-identidad">
          <strong>{nombre || "Tu perfil"}</strong>
          <div className="perfil-resumen-correo">{cuenta?.correo ?? "Cargando cuenta..."}</div>
        </div>
      </section>

      <section className="tarjeta" aria-labelledby="perfil-publico-titulo">
        <div className="seccion-titulo">
          <div><h2 id="perfil-publico-titulo">Perfil público</h2><p>Lo que verán otros dueños en tus publicaciones.</p></div>
        </div>
        <form onSubmit={(e) => void manejarGuardarPerfil(e)} noValidate>
          <div className="campo">
            <label htmlFor="perfil-nombre">Nombre visible</label>
            <input id="perfil-nombre" required maxLength={80} value={nombre} onChange={(e) => setNombre(e.target.value)} />
          </div>
          <div className="campo">
            <span className="etiqueta-campo">Foto de perfil</span>
            <div className="fila-avatar">
              <AvatarUsuario nombre={nombre || cuenta?.correo || "RimayPet"} fotoUrl={fotoUrl} tamano="grande" />
              <button type="button" className="boton boton-secundario" disabled={ocupado !== null} onClick={() => inputFoto.current?.click()}>
                {ocupado === "foto" ? "Cargando foto..." : "Elegir foto"}
              </button>
              {fotoUrl && <button type="button" className="boton boton-texto" onClick={() => setFotoUrl(null)}>Quitar foto</button>}
              <input ref={inputFoto} className="entrada-archivo-oculta" type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => void manejarFoto(e)} />
            </div>
            <span className="texto-ayuda">JPG, PNG o WebP; máximo 5 MB.</span>
          </div>
          <button type="submit" className="boton boton-primario" disabled={ocupado !== null}>
            {ocupado === "perfil" ? "Guardando..." : "Guardar perfil"}
          </button>
        </form>
      </section>

      <section className="tarjeta" aria-labelledby="perfil-ubicacion-titulo">
        <div className="seccion-titulo">
          <div><h2 id="perfil-ubicacion-titulo">Ubicación y alertas</h2><p>La ubicación se aproxima antes de guardarse; solo se usa para alertas cercanas.</p></div>
        </div>
        <form onSubmit={(e) => void manejarGuardarUbicacion(e)} noValidate>
          <div className="fila-doble">
            <div className="campo"><label htmlFor="perfil-latitud">Latitud aproximada</label><input id="perfil-latitud" type="number" step="0.001" value={latitud} onChange={(e) => setLatitud(e.target.value)} /></div>
            <div className="campo"><label htmlFor="perfil-longitud">Longitud aproximada</label><input id="perfil-longitud" type="number" step="0.001" value={longitud} onChange={(e) => setLongitud(e.target.value)} /></div>
          </div>
          <div className="campo">
            <label htmlFor="perfil-radio">Radio para recibir alertas (0,5–20 km)</label>
            <input id="perfil-radio" type="number" min="0.5" max="20" step="0.5" value={radioKm} onChange={(e) => setRadioKm(e.target.value)} />
          </div>
          <div className="acciones">
            <button type="button" className="boton boton-secundario" onClick={usarMiUbicacion}>Usar mi ubicación</button>
            <button type="submit" className="boton boton-primario" disabled={ocupado !== null}>{ocupado === "ubicacion" ? "Guardando..." : "Guardar ubicación"}</button>
          </div>
        </form>
      </section>

      <section className="tarjeta" aria-labelledby="perfil-correo-titulo">
        <div className="seccion-titulo">
          <div><h2 id="perfil-correo-titulo">Correo electrónico</h2><p>Actual: {cuenta?.correo ?? "Cargando..."}</p></div>
        </div>
        <form onSubmit={(e) => void manejarCambiarCorreo(e)} noValidate>
          <div className="campo"><label htmlFor="perfil-correo-nuevo">Nuevo correo</label><input id="perfil-correo-nuevo" type="email" autoComplete="email" required value={correoNuevo} onChange={(e) => setCorreoNuevo(e.target.value)} /></div>
          <div className="campo"><label htmlFor="perfil-correo-clave">Confirma tu contraseña actual</label><input id="perfil-correo-clave" type="password" autoComplete="current-password" required value={contrasenaCorreo} onChange={(e) => setContrasenaCorreo(e.target.value)} /></div>
          <button type="submit" className="boton boton-secundario" disabled={ocupado !== null}>{ocupado === "correo" ? "Actualizando..." : "Actualizar correo"}</button>
        </form>
      </section>

      <section className="tarjeta" aria-labelledby="perfil-contrasena-titulo">
        <div className="seccion-titulo">
          <div><h2 id="perfil-contrasena-titulo">Contraseña</h2><p>Por seguridad, se cerrarán las sesiones y tendrás que ingresar de nuevo.</p></div>
        </div>
        <form onSubmit={(e) => void manejarCambiarContrasena(e)} noValidate>
          <div className="campo"><label htmlFor="perfil-clave-actual">Contraseña actual</label><input id="perfil-clave-actual" type="password" autoComplete="current-password" required value={contrasenaActual} onChange={(e) => setContrasenaActual(e.target.value)} /></div>
          <div className="fila-doble">
            <div className="campo"><label htmlFor="perfil-clave-nueva">Nueva contraseña (mínimo 10 caracteres)</label><input id="perfil-clave-nueva" type="password" autoComplete="new-password" minLength={10} required value={contrasenaNueva} onChange={(e) => setContrasenaNueva(e.target.value)} /></div>
            <div className="campo"><label htmlFor="perfil-clave-confirmacion">Repite la nueva contraseña</label><input id="perfil-clave-confirmacion" type="password" autoComplete="new-password" minLength={10} required value={confirmacionContrasena} onChange={(e) => setConfirmacionContrasena(e.target.value)} /></div>
          </div>
          <button type="submit" className="boton boton-primario" disabled={ocupado !== null}>{ocupado === "contrasena" ? "Actualizando..." : "Cambiar contraseña"}</button>
        </form>
      </section>
    </div>
  );
}
