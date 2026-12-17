import { useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router-dom";
import { ErrorApi } from "../api/tipos";
import type { Mascota, MascotaPublica, PublicacionFeed } from "../api/tipos";
import { AvatarUsuario } from "../componentes/AvatarUsuario";
import { usarSesion } from "../sesion/SesionContexto";

const TIPO_IMAGENES = new Set(["image/jpeg", "image/png", "image/webp"]);

export function PaginaInicio() {
  const { cliente, cuenta, perfil, mascotas, cargarMascotas, cargarPerfil } = usarSesion();
  const selectorImagen = useRef<HTMLInputElement>(null);
  const [publicaciones, setPublicaciones] = useState<PublicacionFeed[]>([]);
  const [mascotasPublicas, setMascotasPublicas] = useState<MascotaPublica[]>([]);
  const [mascotaSeleccionada, setMascotaSeleccionada] = useState("");
  const [texto, setTexto] = useState("");
  const [archivo, setArchivo] = useState<File | null>(null);
  const [cursor, setCursor] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(true);
  const [publicando, setPublicando] = useState(false);

  async function cargarInicio() {
    setCargando(true);
    setError(null);
    try {
      const [pagina, descubrimiento] = await Promise.all([
        cliente.obtenerFeed(),
        cliente.obtenerMascotasDescubrimiento(),
        mascotas.length === 0 ? cargarMascotas() : Promise.resolve(),
        !cuenta || !perfil ? cargarPerfil() : Promise.resolve(),
      ]).then(([feed, descubrir]) => [feed, descubrir] as const);
      setPublicaciones(pagina.publicaciones);
      setCursor(pagina.siguienteCursor);
      setMascotasPublicas(descubrimiento.mascotas);
    } catch (err) {
      setError(err instanceof ErrorApi ? err.detail : "No se pudo cargar el inicio.");
    } finally {
      setCargando(false);
    }
  }

  useEffect(() => {
    void cargarInicio();
  }, [cliente]);

  useEffect(() => {
    if (!mascotaSeleccionada && mascotas.length > 0) setMascotaSeleccionada(mascotas[0]!.id);
  }, [mascotas, mascotaSeleccionada]);

  const mascotasPorId = useMemo(() => {
    const mapa = new Map<string, MascotaPublica | Mascota>();
    for (const mascota of mascotasPublicas) mapa.set(mascota.id, mascota);
    for (const mascota of mascotas) mapa.set(mascota.id, mascota);
    return mapa;
  }, [mascotas, mascotasPublicas]);

  async function manejarPublicacion(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!mascotaSeleccionada) {
      setError("Registra una mascota para publicar en su perfil.");
      return;
    }
    if (!texto.trim() && !archivo) {
      setError("Escribe algo o añade una foto para publicar.");
      return;
    }
    setPublicando(true);
    try {
      const medios = archivo ? [await cliente.subirImagen(archivo)] : [];
      await cliente.crearPublicacion({ idMascota: mascotaSeleccionada, texto: texto.trim(), medios });
      setTexto("");
      setArchivo(null);
      if (selectorImagen.current) selectorImagen.current.value = "";
      await cargarInicio();
    } catch (err) {
      setError(err instanceof ErrorApi ? err.detail : err instanceof Error ? err.message : "No se pudo publicar.");
    } finally {
      setPublicando(false);
    }
  }

  async function cargarMas() {
    if (!cursor) return;
    try {
      const pagina = await cliente.obtenerFeed(cursor);
      setPublicaciones((anteriores) => [...anteriores, ...pagina.publicaciones]);
      setCursor(pagina.siguienteCursor);
    } catch (err) {
      setError(err instanceof ErrorApi ? err.detail : "No se pudo cargar más publicaciones.");
    }
  }

  return (
    <div className="pagina-social">
      <section className="bienvenida">
        <div>
          <p className="sobretitulo">LA COMUNIDAD DE MASCOTAS DE AYACUCHO</p>
          <h1>Hola{perfil?.nombre ? `, ${perfil.nombre}` : ""} <span aria-hidden="true">🐾</span></h1>
          <p>Comparte momentos, descubre mascotas y ayuda a que vuelvan a casa.</p>
        </div>
        <Link to="/reportar" className="boton boton-primario">Reportar una pérdida</Link>
      </section>

      <section className="columna-feed" aria-label="Inicio y publicaciones">
        <form className="tarjeta compositor" onSubmit={(e) => void manejarPublicacion(e)} noValidate>
          <div className="compositor-cabecera">
            <AvatarUsuario nombre={perfil?.nombre ?? cuenta?.correo ?? "Tu perfil"} fotoUrl={perfil?.fotoUrl} />
            <label htmlFor="publicacion-texto">Comparte una actualización de tu mascota</label>
          </div>
          <textarea
            id="publicacion-texto"
            rows={3}
            maxLength={5000}
            placeholder="¿Qué están haciendo hoy?"
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
          />
          {archivo && <div className="archivo-seleccionado">{archivo.name}<button type="button" onClick={() => setArchivo(null)}>Quitar</button></div>}
          <div className="compositor-acciones">
            <select aria-label="Publicar en el perfil de" value={mascotaSeleccionada} onChange={(e) => setMascotaSeleccionada(e.target.value)} disabled={mascotas.length === 0}>
              {mascotas.length === 0 ? <option value="">Primero registra una mascota</option> : mascotas.map((mascota) => <option value={mascota.id} key={mascota.id}>{mascota.nombre}</option>)}
            </select>
            <input ref={selectorImagen} className="entrada-archivo-oculta" type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => {
              const seleccionada = e.target.files?.[0] ?? null;
              if (!seleccionada) return;
              if (!TIPO_IMAGENES.has(seleccionada.type) || seleccionada.size > 5 * 1024 * 1024) {
                setError("Elige una imagen JPG, PNG o WebP de hasta 5 MB.");
                e.target.value = "";
                return;
              }
              setArchivo(seleccionada);
              setError(null);
            }} />
            <button type="button" className="boton boton-texto" onClick={() => selectorImagen.current?.click()}>＋ Foto</button>
            <button type="submit" className="boton boton-primario" disabled={publicando || mascotas.length === 0}>
              {publicando ? "Publicando..." : "Publicar"}
            </button>
          </div>
        </form>

        {error && <div role="alert" className="aviso aviso-error">{error}</div>}
        {cargando && <div className="tarjeta estado-vacio" role="status">Cargando las publicaciones...</div>}
        {!cargando && publicaciones.length === 0 && (
          <div className="tarjeta estado-vacio">
            <span className="ilustracion-vacia" aria-hidden="true">🐕</span>
            <h2>Tu feed empieza aquí</h2>
            <p>Sigue mascotas para ver sus novedades en este espacio.</p>
            <Link to="/explorar" className="boton boton-primario">Descubrir mascotas</Link>
          </div>
        )}
        {!cargando && publicaciones.map((publicacion) => {
          const mascota = mascotasPorId.get(publicacion.idMascota);
          const mascotaPublica = mascota && "nombrePropietario" in mascota ? mascota : null;
          const nombreMascota = mascota?.nombre ?? "Mascota";
          const nombrePropietario = mascotaPublica?.nombrePropietario ?? perfil?.nombre ?? "Tú";
          const fotoPropietario = mascotaPublica?.fotoPropietarioUrl ?? perfil?.fotoUrl;
          return (
            <article className="tarjeta publicacion" key={publicacion.id}>
              <header className="publicacion-cabecera">
                <AvatarUsuario nombre={nombrePropietario} fotoUrl={fotoPropietario} />
                <div><strong>{nombrePropietario}</strong><span>con {nombreMascota} · {new Date(publicacion.creadoEn).toLocaleString("es-PE", { dateStyle: "medium", timeStyle: "short" })}</span></div>
                <Link to="/explorar" className="enlace-sutil">Conocer</Link>
              </header>
              {publicacion.texto && <p className="publicacion-texto">{publicacion.texto}</p>}
              {publicacion.medios.map((medio) => <img className="publicacion-imagen" src={medio} alt={`Foto de ${nombreMascota}`} key={medio} loading="lazy" />)}
              <footer className="publicacion-pie"><span>🐾 Una historia de {nombreMascota}</span><Link to="/mensajes">Enviar mensaje</Link></footer>
            </article>
          );
        })}
        {cursor && !cargando && <button className="boton boton-secundario boton-cargar-mas" type="button" onClick={() => void cargarMas()}>Ver publicaciones anteriores</button>}
      </section>
    </div>
  );
}
