import { NavLink, useNavigate } from "react-router-dom";
import { AvatarUsuario } from "./AvatarUsuario";
import { usarSesion } from "../sesion/SesionContexto";

export function Encabezado() {
  const { autenticado, cuenta, perfil, errorCargaPerfil, cerrarSesion } = usarSesion();
  const navegar = useNavigate();

  async function manejarCierre() {
    try {
      await cerrarSesion();
      navegar("/login", { replace: true });
    } catch {
      navegar("/login", { replace: true, state: { mensaje: "Se cerró la sesión en este dispositivo, pero no se pudo confirmar el cierre con el servidor." } });
    }
  }

  const enlaces = [
    { to: "/", texto: "Inicio", icono: "⌂" },
    { to: "/explorar", texto: "Explorar", icono: "⌕" },
    { to: "/mascotas", texto: "Mis mascotas", icono: "♧" },
    { to: "/mensajes", texto: "Mensajes", icono: "✉" },
  ];

  return (
    <>
      <header className="encabezado">
        <div className="encabezado-contenido">
          <NavLink to={autenticado ? "/" : "/login"} className="marca" aria-label="RimayPet, inicio">
            <img src="/icons/RimayPet_logo_icono-192.png" alt="" />
            <span>RimayPet</span>
          </NavLink>
          {autenticado ? (
            <>
              <nav className="navegacion" aria-label="Navegación principal">
                {enlaces.map((enlace) => (
                  <NavLink key={enlace.to} to={enlace.to} end={enlace.to === "/"} className="enlace-nav">
                    {enlace.texto}
                  </NavLink>
                ))}
                <NavLink to="/reportar" className="boton boton-nav-alerta">Reportar pérdida</NavLink>
              </nav>
              <details className="menu-cuenta">
                <summary aria-label="Abrir menú de cuenta">
                  <AvatarUsuario nombre={perfil?.nombre ?? cuenta?.correo ?? "Mi cuenta"} fotoUrl={perfil?.fotoUrl} tamano="pequeno" />
                  <span className="correo-menu">{cuenta?.correo ?? (errorCargaPerfil ? "Cuenta no disponible" : "Cargando cuenta...")}</span>
                  <span className="flecha-menu" aria-hidden="true">⌄</span>
                </summary>
                <div className="menu-cuenta-panel">
                  <div className="menu-cuenta-identidad">
                    <AvatarUsuario nombre={perfil?.nombre ?? cuenta?.correo ?? "Mi cuenta"} fotoUrl={perfil?.fotoUrl} />
                    <div>
                      <strong>{perfil?.nombre ?? "Tu perfil"}</strong>
                      <span aria-live="polite">{cuenta?.correo ?? errorCargaPerfil ?? "Cargando cuenta..."}</span>
                    </div>
                  </div>
                  <NavLink to="/perfil" className="opcion-menu">Editar perfil y cuenta</NavLink>
                  <button type="button" className="opcion-menu opcion-menu-salir" onClick={() => void manejarCierre()}>
                    Cerrar sesión
                  </button>
                </div>
              </details>
              <nav className="navegacion-movil" aria-label="Navegación móvil">
                {enlaces.map((enlace) => (
                  <NavLink key={enlace.to} to={enlace.to} end={enlace.to === "/"} className="enlace-movil">
                    <span className="icono-movil" aria-hidden="true">{enlace.icono}</span>
                    <span>{enlace.texto}</span>
                  </NavLink>
                ))}
                <NavLink to="/perfil" className="enlace-movil">
                  <AvatarUsuario nombre={perfil?.nombre ?? cuenta?.correo ?? "Mi cuenta"} fotoUrl={perfil?.fotoUrl} tamano="pequeno" />
                  <span>Perfil</span>
                </NavLink>
              </nav>
            </>
          ) : (
            <nav className="navegacion" aria-label="Navegación principal">
              <NavLink to="/login" className="enlace-nav">Iniciar sesión</NavLink>
              <NavLink to="/registro" className="boton boton-nav-alerta">Crear cuenta</NavLink>
              <NavLink to="/estado" className="enlace-nav">Estado</NavLink>
            </nav>
          )}
        </div>
      </header>
      {autenticado && (
        <nav className="navegacion-movil-secundaria" aria-label="Acciones">
          <NavLink to="/reportar">+ Reportar mascota perdida</NavLink>
        </nav>
      )}
    </>
  );
}
