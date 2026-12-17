import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ErrorApi } from "../api/tipos";
import type { MascotaPublica } from "../api/tipos";
import { AvatarUsuario } from "../componentes/AvatarUsuario";
import { usarSesion } from "../sesion/SesionContexto";

export function PaginaExplorar() {
  const { cliente } = usarSesion();
  const [mascotas, setMascotas] = useState<MascotaPublica[]>([]);
  const [siguiendo, setSiguiendo] = useState<Set<string>>(new Set());
  const [busqueda, setBusqueda] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(true);
  const [ocupado, setOcupado] = useState<string | null>(null);

  useEffect(() => {
    let activa = true;
    void Promise.all([cliente.obtenerMascotasDescubrimiento(), cliente.obtenerSeguimientos()])
      .then(([descubrimiento, seguimientos]) => {
        if (!activa) return;
        setMascotas(descubrimiento.mascotas);
        setSiguiendo(new Set(seguimientos.idMascotas));
      })
      .catch((err: unknown) => setError(err instanceof ErrorApi ? err.detail : "No se pudo cargar la comunidad."))
      .finally(() => { if (activa) setCargando(false); });
    return () => { activa = false; };
  }, [cliente]);

  const resultados = useMemo(() => {
    const termino = busqueda.trim().toLocaleLowerCase("es");
    if (!termino) return mascotas;
    return mascotas.filter((mascota) => `${mascota.nombre} ${mascota.especie} ${mascota.nombrePropietario}`.toLocaleLowerCase("es").includes(termino));
  }, [busqueda, mascotas]);

  async function alternarSeguimiento(mascota: MascotaPublica) {
    setError(null);
    setOcupado(mascota.id);
    try {
      if (siguiendo.has(mascota.id)) {
        await cliente.dejarDeSeguirMascota(mascota.id);
        setSiguiendo((actual) => { const siguiente = new Set(actual); siguiente.delete(mascota.id); return siguiente; });
      } else {
        await cliente.seguirMascota(mascota.id);
        setSiguiendo((actual) => new Set(actual).add(mascota.id));
      }
    } catch (err) {
      setError(err instanceof ErrorApi ? err.detail : "No se pudo actualizar el seguimiento.");
    } finally {
      setOcupado(null);
    }
  }

  return (
    <div className="pagina-social">
      <header className="encabezado-pagina">
        <p className="sobretitulo">COMUNIDAD</p>
        <h1>Explorar mascotas</h1>
        <p>Encuentra mascotas de la comunidad y sigue sus novedades.</p>
      </header>
      <section className="tarjeta">
        <label className="busqueda-comunidad" htmlFor="buscar-comunidad"><span aria-hidden="true">⌕</span><input id="buscar-comunidad" type="search" placeholder="Buscar mascota, especie o dueño" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} /></label>
      </section>
      {error && <div role="alert" className="aviso aviso-error">{error}</div>}
      {cargando && <div className="tarjeta estado-vacio" role="status">Buscando en la comunidad...</div>}
      {!cargando && resultados.length === 0 && <div className="tarjeta estado-vacio"><span className="ilustracion-vacia" aria-hidden="true">🐾</span><h2>No encontramos resultados</h2><p>Prueba con otro nombre o vuelve más tarde.</p></div>}
      {!cargando && resultados.length > 0 && (
        <div className="rejilla-mascotas">
          {resultados.map((mascota) => (
            <article className="tarjeta tarjeta-mascota-social" key={mascota.id}>
              <div className="mascota-social-identidad">
                <AvatarUsuario nombre={mascota.nombrePropietario} fotoUrl={mascota.fotoPropietarioUrl} tamano="grande" />
                <div><h2>{mascota.nombre}</h2><p>{mascota.especie} · de {mascota.nombrePropietario}</p></div>
              </div>
              <p className="texto-ayuda">Conoce sus novedades y ayuda a su dueño a mantener su perfil al día.</p>
              <div className="acciones">
                <button className={siguiendo.has(mascota.id) ? "boton boton-secundario" : "boton boton-primario"} type="button" disabled={ocupado === mascota.id} onClick={() => void alternarSeguimiento(mascota)}>
                  {ocupado === mascota.id ? "Guardando..." : siguiendo.has(mascota.id) ? "Siguiendo" : "Seguir"}
                </button>
                <Link className="boton boton-texto" to={`/mensajes?nuevo=${encodeURIComponent(mascota.idPropietario)}`}>Mensaje</Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
